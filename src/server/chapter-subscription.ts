import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { liveMember, todayInIndia } from "@/lib/chapter";
import { audit } from "./audit";
import type { SessionAdmin } from "./auth/session";
import { loadRows } from "./college-students";
import { HttpError } from "./http";
import { scope } from "./seats";
import { RENEWAL_SOON_DAYS } from "./chapter-renewals";

// The college admin's Subscription page (board 96, DC-160, DC-202). Every query starts from the signed-in admin's own chapter (scope).
type Meta = { ip?: string | null; userAgent?: string | null };
const day = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export type KeepRow = { id: string; name: string; email: string; year: string | null; attended: number | null; held: number; percent: number | null; certificates: number; skills: number | null };
export type SubscriptionView = {
  state: "waiting" | "choose" | "nothing" | "renewed" | "active" | "complimentary";
  validUntil?: string;
  chapterName: string;
  contactEmail?: string | null; // from Billing settings; the Contact DOS Club button shows only when the owner has filled it
  renewed?: { until: string; kept: number };
  choose?: { toKeep: number; students: number; losing: number; seatsNow: number; seatsAfter: number; currentStart: string; currentEnd: string; newStart: string; newEnd: string; rows: KeepRow[]; selected: string[] };
};

async function pendingOf(chapterId: string) {
  return db.chapterRenewal.findFirst({ where: { chapterId, status: "PENDING" }, orderBy: { createdAt: "desc" }, include: { keeps: true } });
}

export async function subscriptionView(actor: SessionAdmin, today = todayInIndia(), now = Date.now()): Promise<SubscriptionView> {
  const ch = await scope(actor, { readOnly: true });
  const pending = await pendingOf(ch.id);
  if (pending) {
    const all = await loadRows(ch.id, ch.startsOn, now);
    const live = new Set((await db.member.findMany({ where: { chapterId: ch.id, ...liveMember(today) }, select: { id: true } })).map((m) => m.id));
    const rows: KeepRow[] = all
      .filter((r) => r.status !== "deactivated" && live.has(r.id))
      .map((r) => ({ id: r.id, name: r.name, email: r.email, year: r.year, attended: r.attended, held: r.held, percent: r.percent, certificates: r.certificates, skills: r.skills }))
      .sort((a, b) => (b.attended ?? -1) - (a.attended ?? -1) || a.name.localeCompare(b.name));
    const saved = pending.keeps.map((k) => k.memberId).filter((id) => rows.some((r) => r.id === id));
    const selected = saved.length ? saved : rows.slice(0, pending.seats).map((r) => r.id); // OQ-190: with no saved choice the best attendance is pre-selected
    return {
      state: "choose", chapterName: ch.name,
      choose: { toKeep: pending.seats, students: rows.length, losing: Math.max(0, rows.length - pending.seats), seatsNow: ch.seats ?? 0, seatsAfter: pending.seats, currentStart: day(ch.startsOn), currentEnd: day(ch.endsOn), newStart: day(pending.termStart), newEnd: day(pending.termEnd), rows, selected },
    };
  }
  const last = await db.chapterRenewal.findFirst({ where: { chapterId: ch.id, status: "CONFIRMED" }, orderBy: { createdAt: "desc" }, include: { _count: { select: { keeps: true } } } });
  const endsOn = day(ch.endsOn);
  // A renewal that is the chapter's current term and not inside the next renewal window counts as done.
  if (last && day(last.termEnd) === endsOn && endsOn > addDays(today, RENEWAL_SOON_DAYS)) {
    const kept = await db.member.count({ where: { chapterId: ch.id, ...liveMember(today) } });
    return { state: last._count.keeps > 0 ? "renewed" : "nothing", chapterName: ch.name, renewed: { until: endsOn, kept } };
  }
  // DC-366: nothing is due yet, so the page says what the college has instead of "waiting".
  if (endsOn > addDays(today, RENEWAL_SOON_DAYS)) return { state: ch.complimentary ? "complimentary" : "active", chapterName: ch.name, validUntil: endsOn };
  const bs = await db.billingSettings.findUnique({ where: { id: 1 }, select: { contactEmail: true } });
  return { state: "waiting", chapterName: ch.name, contactEmail: bs?.contactEmail ?? null };
}

const idsSchema = z.array(z.string().min(1).max(64)).max(1000);

async function checkedIds(chapterId: string, raw: unknown) {
  const ids = [...new Set(idsSchema.parse(raw))];
  const found = await db.member.count({ where: { id: { in: ids }, chapterId, ...liveMember(todayInIndia()) } });
  if (found !== ids.length) throw new HttpError(404, "Student not found");
  return ids;
}

/** Save my choice: can be repeated until confirm and may hold fewer than the seats, never more. */
export async function saveKeepChoice(actor: SessionAdmin, raw: unknown, meta: Meta = {}) {
  const ch = await scope(actor);
  const pending = await pendingOf(ch.id);
  if (!pending) throw new HttpError(404, "No renewal is waiting for your choice");
  const ids = await checkedIds(ch.id, raw);
  if (ids.length > pending.seats) throw new HttpError(422, `Choose at most ${pending.seats} students`);
  await db.$transaction(async (tx) => {
    await tx.chapterRenewalKeep.deleteMany({ where: { renewalId: pending.id } });
    await tx.chapterRenewalKeep.createMany({ data: ids.map((memberId) => ({ renewalId: pending.id, memberId })) });
    await audit(tx, { actorId: actor.id, action: "chapter.renewal.choose", entity: "chapter", entityId: ch.id, after: { kept: ids.length, seats: pending.seats }, ip: meta.ip, userAgent: meta.userAgent });
  });
}

/** Confirm renewal: exactly the seat count. Applies the new term and seats; every student not kept leaves the chapter (they stay active members and can renew on their own). */
export async function confirmRenewal(actor: SessionAdmin, raw: unknown, meta: Meta = {}) {
  const ch = await scope(actor);
  const ids = await checkedIds(ch.id, raw);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM one.chapters WHERE id = ${ch.id} FOR UPDATE`;
    const pending = await tx.chapterRenewal.findFirst({ where: { chapterId: ch.id, status: "PENDING" }, orderBy: { createdAt: "desc" } });
    if (!pending) throw new HttpError(404, "No renewal is waiting for your choice");
    if (ids.length !== pending.seats) throw new HttpError(422, `Choose exactly ${pending.seats} students to keep`);
    const leaving = await tx.member.findMany({ where: { chapterId: ch.id, ...liveMember(todayInIndia()), id: { notIn: ids } }, select: { id: true } });
    await tx.chapterRenewalKeep.deleteMany({ where: { renewalId: pending.id } });
    await tx.chapterRenewalKeep.createMany({ data: ids.map((memberId) => ({ renewalId: pending.id, memberId })) });
    if (leaving.length) await tx.member.updateMany({ where: { id: { in: leaving.map((m) => m.id) } }, data: { expiresOn: pending.termStart } }); // they keep access until the new term starts (DC-203)
    await tx.chapter.update({ where: { id: ch.id }, data: { endsOn: pending.termEnd, seats: pending.seats, paymentRef: pending.reference, complimentary: false, accessUntil: null } });
    await tx.chapterRenewal.update({ where: { id: pending.id }, data: { status: "CONFIRMED", confirmedAt: new Date() } });
    await audit(tx, { actorId: actor.id, action: "chapter.renewal.confirm", entity: "chapter", entityId: ch.id, before: { endsOn: day(ch.endsOn), seats: ch.seats }, after: { endsOn: day(pending.termEnd), seats: pending.seats, kept: ids.length, left: leaving.length }, ip: meta.ip, userAgent: meta.userAgent });
  });
}
