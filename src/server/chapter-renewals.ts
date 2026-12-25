import "server-only";
import { db } from "@/lib/db";
import { toCsv } from "@/lib/csv-export";
import { addDays, chapterStatus, liveMember, termEnd, todayInIndia, type ChapterStatus } from "@/lib/chapter";
import { emailRenewalRecorded, type RenewalMailDeps } from "./chapter-renewal-email";
import { allowAccessSchema, extendTermSchema, recordRenewalSchema, renewalListSchema, suspendSchema } from "@/lib/validation/chapter-renewal";
import { audit } from "./audit";
import type { SessionAdmin } from "./auth/session";
import { HttpError } from "./http";
import { getRateCard } from "./renewal";
import { parseOrThrow } from "./validate";

// College chapter renewals (boards 97, 98, DC-201): the colleges pay offline, a Super Admin records it. Every action is logged with its reason.
type Meta = { ip?: string | null; userAgent?: string | null };
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can manage chapter renewals");
};
const day = (d: Date) => d.toISOString().slice(0, 10);
const NOTICE_DAYS = [30, 14, 7, 1] as const;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

export type RenewalRow = { id: string; name: string; endsOn: string; status: ChapterStatus; seatsUsed: number; seats: number; sent: Record<number, boolean>; bounced: boolean; accessUntil: string | null };
export const RENEWAL_SOON_DAYS = 60;

async function collegeChapter(id: string) {
  const c = await db.chapter.findFirst({ where: { id, kind: "COLLEGE", deletedAt: null } });
  if (!c) throw new HttpError(404, "Chapter not found");
  return c;
}

export async function listChapterRenewals(actor: SessionAdmin, rawQuery: unknown, today = todayInIndia()) {
  requireSuper(actor);
  const q = parseOrThrow(renewalListSchema, rawQuery);
  const [chapters, used, notices] = await Promise.all([
    db.chapter.findMany({ where: { kind: "COLLEGE", deletedAt: null }, orderBy: [{ endsOn: "asc" }, { name: "asc" }] }),
    db.member.groupBy({ by: ["chapterId"], where: { ...liveMember(today), chapterId: { not: null } }, _count: { _all: true } }),
    db.chapterNotice.findMany({ select: { chapterId: true, termEnd: true, daysLeft: true, bounced: true } }),
  ]);
  const usedBy = new Map(used.map((u) => [u.chapterId!, u._count._all]));
  const all: RenewalRow[] = chapters.map((c) => {
    const endsOn = day(c.endsOn);
    const mine = notices.filter((n) => n.chapterId === c.id && day(n.termEnd) === endsOn);
    return {
      id: c.id, name: c.name, endsOn, seats: c.seats ?? 0, seatsUsed: usedBy.get(c.id) ?? 0,
      status: chapterStatus({ kind: c.kind, startsOn: day(c.startsOn), endsOn, seats: c.seats, suspended: !!c.suspendedAt, accessUntil: c.accessUntil ? day(c.accessUntil) : null }, today),
      sent: Object.fromEntries(NOTICE_DAYS.map((d) => [d, mine.some((n) => n.daysLeft === d)])), bounced: mine.some((n) => n.bounced), accessUntil: c.accessUntil ? day(c.accessUntil) : null,
    };
  });
  const soon = (r: RenewalRow) => r.status.kind === "active" && daysBetween(today, r.endsOn) <= RENEWAL_SOON_DAYS;
  const is = (k: ChapterStatus["kind"]) => (r: RenewalRow) => r.status.kind === k;
  const filters = { soon, grace: is("grace"), expired: is("expired"), suspended: is("suspended"), exception: is("exception"), all: () => true };
  const counts = Object.fromEntries(Object.entries(filters).map(([k, f]) => [k, all.filter(f).length])) as Record<keyof typeof filters, number>;
  const search = q.search?.toLowerCase();
  const matching = all.filter(filters[q.status]).filter((r) => !search || r.name.toLowerCase().includes(search));
  return { rows: matching.slice(0, q.limit), total: matching.length, limit: q.limit, counts, bouncedRows: all.filter((r) => r.bounced) };
}

/** What the action page shows: the chapter, the defaults for the new term, and the price that decides the amount due. */
export async function renewalForm(actor: SessionAdmin, id: string, today = todayInIndia()) {
  requireSuper(actor);
  const c = await collegeChapter(id);
  const [used, rate, history] = await Promise.all([
    db.member.count({ where: { chapterId: id, ...liveMember(today) } }),
    getRateCard(),
    db.chapterRenewal.findMany({ where: { chapterId: id }, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  const endsOn = day(c.endsOn);
  const start = addDays(endsOn, 1);
  return {
    id: c.id, name: c.name, seats: c.seats ?? 0, seatsUsed: used, endsOn, suspended: !!c.suspendedAt, accessUntil: c.accessUntil ? day(c.accessUntil) : null,
    status: chapterStatus({ kind: c.kind, startsOn: day(c.startsOn), endsOn, seats: c.seats, suspended: !!c.suspendedAt, accessUntil: c.accessUntil ? day(c.accessUntil) : null }, today),
    defaultStart: start, defaultEnd: termEnd(start), studyingPrice: rate.studying,
    history: history.map((h) => ({ id: h.id, termStart: day(h.termStart), termEnd: day(h.termEnd), seats: h.seats, amountReceived: h.amountReceived, paidOn: day(h.paidOn), reference: h.reference, flagged: h.flagged })),
  };
}

/** Record the offline payment: the new term starts the day after the old one ends (52 weeks), amount due = seats x the studying price. A different amount needs a note and is flagged. */
export async function recordRenewal(actor: SessionAdmin, id: string, raw: unknown, meta: Meta = {}, mailDeps: RenewalMailDeps = {}) {
  requireSuper(actor);
  const d = parseOrThrow(recordRenewalSchema, raw);
  const c = await collegeChapter(id);
  const endsOn = day(c.endsOn);
  const defaultStart = addDays(endsOn, 1);
  if (d.termStart !== defaultStart && !d.note) throw new HttpError(422, "Write a note when the new term does not start the day after the current one ends");
  const newEnd = termEnd(d.termStart);
  if (newEnd <= endsOn) throw new HttpError(422, "The new term must end after the current one");
  const used = await db.member.count({ where: { chapterId: id, ...liveMember(todayInIndia()) } });
  if (await db.chapterRenewal.count({ where: { chapterId: id, status: "PENDING" } })) throw new HttpError(409, "A renewal is waiting for the college admin to choose students to keep. It must be confirmed first.");
  const due = d.seats * (await getRateCard()).studying;
  const flagged = d.amountReceived !== due;
  if (flagged && !d.note) throw new HttpError(422, `Amount received is not Rs ${due}. Write a note to record it; it is flagged.`);
  // Fewer seats than students (board 96, DC-202): the renewal waits as PENDING and the chapter does not change until the college admin chooses who to keep and confirms.
  const pending = d.seats < used;
  const saved = await db.$transaction(async (tx) => {
    const r = await tx.chapterRenewal.create({ data: { chapterId: id, termStart: new Date(`${d.termStart}T00:00:00Z`), termEnd: new Date(`${newEnd}T00:00:00Z`), seats: d.seats, amountDue: due, amountReceived: d.amountReceived, paidOn: new Date(`${d.paidOn}T00:00:00Z`), reference: d.reference, note: d.note, flagged, recordedBy: actor.id, status: pending ? "PENDING" : "CONFIRMED", confirmedAt: pending ? null : new Date() } });
    if (!pending) await tx.chapter.update({ where: { id }, data: { endsOn: new Date(`${newEnd}T00:00:00Z`), seats: d.seats, paymentRef: d.reference, complimentary: false, accessUntil: null } });
    await audit(tx, { actorId: actor.id, action: "chapter.renewal.record", entity: "chapter", entityId: id, before: { endsOn, seats: c.seats, accessUntil: c.accessUntil ? day(c.accessUntil) : null }, after: { termStart: d.termStart, endsOn: newEnd, seats: d.seats, amountDue: due, amountReceived: d.amountReceived, paidOn: d.paidOn, reference: d.reference, flagged, pending }, reason: d.note, ip: meta.ip, userAgent: meta.userAgent });
    return r;
  });
  await emailRenewalRecorded(c, { termStart: d.termStart, termEnd: newEnd, seats: d.seats, students: used, waiting: pending }, mailDeps);
  return saved;
}

/** A term is 52 weeks; this moves the end date by hand and only with a reason (logged). */
export async function extendTerm(actor: SessionAdmin, id: string, raw: unknown, meta: Meta = {}) {
  requireSuper(actor);
  const d = parseOrThrow(extendTermSchema, raw);
  const c = await collegeChapter(id);
  const endsOn = day(c.endsOn);
  if (d.newEnd <= endsOn) throw new HttpError(422, `New end date must be after ${endsOn}`);
  await db.$transaction(async (tx) => {
    await tx.chapter.update({ where: { id }, data: { endsOn: new Date(`${d.newEnd}T00:00:00Z`) } });
    await audit(tx, { actorId: actor.id, action: "chapter.term.extend", entity: "chapter", entityId: id, before: { endsOn }, after: { endsOn: d.newEnd }, reason: d.reason, ip: meta.ip, userAgent: meta.userAgent });
  });
}

/** For a disputed invoice: access continues until the chosen day, then stops by itself (the status reads Exception after the grace). */
export async function allowAccess(actor: SessionAdmin, id: string, raw: unknown, meta: Meta = {}, today = todayInIndia()) {
  requireSuper(actor);
  const d = parseOrThrow(allowAccessSchema, raw);
  const c = await collegeChapter(id);
  if (d.until <= today) throw new HttpError(422, "Access until must be a day after today");
  await db.$transaction(async (tx) => {
    await tx.chapter.update({ where: { id }, data: { accessUntil: new Date(`${d.until}T00:00:00Z`) } });
    await audit(tx, { actorId: actor.id, action: "chapter.access.allow", entity: "chapter", entityId: id, before: { accessUntil: c.accessUntil ? day(c.accessUntil) : null }, after: { accessUntil: d.until }, reason: d.reason, ip: meta.ip, userAgent: meta.userAgent });
  });
}

/** Suspend with the reason that goes in the log (board 98). Same effect as the existing suspend (DC-025). */
export async function suspendWithReason(actor: SessionAdmin, id: string, raw: unknown, meta: Meta = {}) {
  requireSuper(actor);
  const d = parseOrThrow(suspendSchema, raw);
  const c = await collegeChapter(id);
  if (c.suspendedAt) throw new HttpError(409, "This chapter is already suspended.");
  await db.$transaction(async (tx) => {
    await tx.chapter.update({ where: { id }, data: { suspendedAt: new Date() } });
    await audit(tx, { actorId: actor.id, action: "chapter.suspend", entity: "chapter", entityId: id, reason: d.reason, ip: meta.ip, userAgent: meta.userAgent });
  });
}

export const STATUS_LABEL: Record<ChapterStatus["kind"], string> = { active: "Active", grace: "Grace", expired: "Expired", suspended: "Suspended", exception: "Exception", not_started: "Not started", always_on: "Always on" };

/** The list as a CSV with the same filters as the screen (CLAUDE.md section 6: cells starting = + - @ are escaped). */
export async function chapterRenewalsCsv(actor: SessionAdmin, rawQuery: unknown, today = todayInIndia()): Promise<string> {
  const { rows } = await listChapterRenewals(actor, { ...(rawQuery as object), limit: 200 }, today);
  return toCsv(["Chapter", "Ends", "Status", "Seats used", "Seats", "30 days", "14 days", "7 days", "1 day", "Email bounced", "Access until"],
    rows.map((r) => [r.name, r.endsOn, STATUS_LABEL[r.status.kind], r.seatsUsed, r.seats, ...NOTICE_DAYS.map((d) => (r.sent[d] ? "sent" : "")), r.bounced ? "yes" : "", r.accessUntil ?? ""]));
}
