import "server-only";
import { db } from "@/lib/db";
import { toCsv } from "@/lib/csv-export";
import { canEnrol, chapterStatus, liveMember, todayInIndia, type ChapterStatus } from "@/lib/chapter";
import { checkCsvUpload, parseStudentCsv } from "@/lib/csv";
import { addStudentSchema, newEmailSchema } from "@/lib/validation/seat";
import { audit } from "./audit";
import { randomToken, sha256Hex } from "./auth/crypto";
import type { SessionAdmin } from "./auth/session";
import { sendEmail, type EmailMessage, type SendResult } from "./email/send";
import { emailAssets, studentInvite } from "./email/templates";
import { runtimeFlags, zoomMayRegister, type RuntimeFlags } from "./runtime-flags";
import { HttpError } from "./http";
import { normaliseEmail } from "./identity/resolve";

type Meta = { ip?: string; userAgent?: string | null };
export type SeatDeps = { mail?: (m: EmailMessage) => Promise<SendResult>; origin?: string; now?: Date; flags?: RuntimeFlags };
type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/** The invite link lives 14 days (owner's email template, DC-020). */
export const INVITE_DAYS = 14;
const MSG_TAKEN = "This email is already registered with DOS Club One.";

/** The college admin's own chapter. A deleted chapter gives no access; a suspended one is read-only (DC-025). */
export async function scope(actor: SessionAdmin, opts: { readOnly?: boolean } = {}) {
  if (actor.role !== "COLLEGE_ADMIN") throw new HttpError(403, "Only a college admin can manage seats");
  const link = await db.chapterAdmin.findUnique({ where: { adminUserId: actor.id }, include: { chapter: true } });
  if (!link || link.chapter.deletedAt) throw new HttpError(403, "No chapter is linked to this account");
  if (link.chapter.suspendedAt && !opts.readOnly) throw new HttpError(403, "This chapter is suspended. Contact DOS Club.");
  return link.chapter;
}

const day = (d: Date) => d.toISOString().slice(0, 10);
export const like = (c: { kind: "COLLEGE" | "COMMON"; startsOn: Date; endsOn: Date; seats: number | null; suspendedAt?: Date | null; accessUntil?: Date | null }) => ({ kind: c.kind, startsOn: day(c.startsOn), endsOn: day(c.endsOn), seats: c.seats, suspended: !!c.suspendedAt, accessUntil: c.accessUntil ? day(c.accessUntil) : null });
export const used = (tx: Pick<typeof db, "member">, chapterId: string) => tx.member.count({ where: { chapterId, ...liveMember(todayInIndia()) } });
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const originOf = (deps: SeatDeps) => deps.origin ?? process.env.APP_ORIGIN ?? "http://localhost:3000";

async function ownMember(chapterId: string, memberId: string) {
  const m = await db.member.findFirst({ where: { id: memberId, chapterId } });
  if (!m) throw new HttpError(404, "Student not found");
  return m;
}

/** Cancels any older unused link and issues a new one-time link. Only the hash is stored. */
export async function issueInvite(tx: Tx, memberId: string, now: Date) {
  await tx.invite.deleteMany({ where: { memberId, usedAt: null } });
  const token = randomToken(32);
  const inv = await tx.invite.create({ data: { memberId, tokenHash: sha256Hex(token), expiresAt: new Date(now.getTime() + INVITE_DAYS * 864e5) } });
  return { token, id: inv.id };
}

/** The text an admin pastes into WhatsApp. TODO(QUESTION) OQ-14: standard wording until the owner supplies the final text. */
export function inviteMessageText(p: { firstName: string; chapterName: string; link: string }) {
  return `Hello ${p.firstName}, ${p.chapterName} has reserved a seat for you at DOS Club ONE. Open your personal link and sign in with the Google, Microsoft or GitHub account that uses this email: ${p.link}\nThe link works once and expires in ${INVITE_DAYS} days. Please do not forward it.`;
}

async function sendInviteEmail(deps: SeatDeps, m: { id: string; name: string; email: string }, chapterName: string, invite: { token: string; id: string }): Promise<{ sent: true } | { sent: false; reason: string }> {
  // Outside the live site only addresses on the test list get email (OQ-38, DC-051). The admin can still copy the invite message.
  if (!zoomMayRegister(deps.flags ?? runtimeFlags(), { email: m.email, isTest: false })) return { sent: false, reason: "not_on_test_list" };
  const origin = originOf(deps);
  emailAssets.logoUrl = origin.startsWith("https://") ? `${origin}/brand/dos-club-logo.png` : undefined; // mail apps load only https images
  const r = studentInvite({ firstName: firstName(m.name), chapterName, inviteUrl: `${origin}/invite/${invite.token}`, expiresInDays: INVITE_DAYS });
  const res = await (deps.mail ?? sendEmail)({ to: { email: m.email, name: m.name }, subject: r.subject, text: r.text, html: r.html, idempotencyKey: `invite-${invite.id}` });
  if (!res.ok) return { sent: false, reason: res.reason };
  await db.emailMessage.create({ data: { provider: res.provider, providerMessageId: res.id, kind: "invite", memberId: m.id } });
  return { sent: true };
}

export type SeatStatus = "active" | "invited" | "bounced";
export type SeatRow = { id: string; name: string; email: string; status: SeatStatus };
export type SeatsView = { seats: SeatRow[]; summary: { chapterName: string; seats: number; used: number; endsOn: string; status: ChapterStatus } };

export async function listSeats(actor: SessionAdmin, now = new Date()): Promise<SeatsView> {
  const ch = await scope(actor, { readOnly: true });
  const rows = await db.member.findMany({
    where: { chapterId: ch.id, ...liveMember(todayInIndia(now)) },
    orderBy: [{ name: "asc" }],
    include: { emailMessages: { where: { kind: "invite" }, orderBy: { createdAt: "desc" }, take: 1 } },
  });
  const seats = rows.map((m): SeatRow => ({ id: m.id, name: m.name, email: m.email, status: m.status === "ACTIVE" ? "active" : m.emailMessages[0]?.status === "BOUNCED" ? "bounced" : "invited" }));
  return { seats, summary: { chapterName: ch.name, seats: ch.seats ?? 0, used: rows.length, endsOn: day(ch.endsOn), status: chapterStatus(like(ch), todayInIndia(now)) } };
}

export async function addStudent(actor: SessionAdmin, raw: unknown, meta: Meta, deps: SeatDeps = {}) {
  const ch = await scope(actor);
  const d = addStudentSchema.parse(raw);
  const now = deps.now ?? new Date();
  const emailKey = normaliseEmail(d.email);
  const { memberId, invite } = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM one.chapters WHERE id = ${ch.id} FOR UPDATE`; // two admins adding at once cannot both take the last seat
    const check = canEnrol(like(ch), await used(tx, ch.id), todayInIndia(now));
    if (!check.ok) throw new HttpError(409, check.reason === "no_free_seat" ? "No free seats. Remove or revoke a student first." : check.reason === "chapter_suspended" ? "This chapter is suspended." : "This chapter has ended, so new students cannot be added.");
    const existing = await tx.member.findUnique({ where: { emailKey } });
    // A student who is active or invited anywhere is taken. One who was removed or revoked (DEACTIVATED) is free again, for this chapter or any other (DC-026).
    if (existing && existing.status !== "DEACTIVATED") throw new HttpError(409, MSG_TAKEN, { fields: { email: MSG_TAKEN } });
    const member = existing
      ? await tx.member.update({ where: { id: existing.id }, data: { name: d.name, email: d.email, status: "INVITED", deactivatedAt: null, chapterId: ch.id } })
      : await tx.member.create({ data: { name: d.name, email: d.email, emailKey, chapterId: ch.id } });
    const inv = await issueInvite(tx, member.id, now);
    await audit(tx, { actorId: actor.id, action: "seat.add", entity: "member", entityId: member.id, after: { chapterId: ch.id, reactivated: !!existing, fromChapterId: existing?.chapterId ?? null }, ip: meta.ip, userAgent: meta.userAgent });
    return { memberId: member.id, invite: inv };
  });
  const r = await sendInviteEmail(deps, { id: memberId, name: d.name, email: d.email }, ch.name, invite);
  return { memberId, emailSent: r.sent, emailProblem: r.sent ? undefined : r.reason };
}

export async function copyInviteMessage(actor: SessionAdmin, memberId: string, meta: Meta, deps: SeatDeps = {}) {
  const ch = await scope(actor);
  const m = await ownMember(ch.id, memberId);
  if (m.status !== "INVITED") throw new HttpError(409, "Only an invited student has a pending invite.");
  const inv = await db.$transaction(async (tx) => {
    const i = await issueInvite(tx, m.id, deps.now ?? new Date());
    await audit(tx, { actorId: actor.id, action: "seat.invite_copied", entity: "member", entityId: m.id, ip: meta.ip, userAgent: meta.userAgent });
    return i;
  });
  return { text: inviteMessageText({ firstName: firstName(m.name), chapterName: ch.name, link: `${originOf(deps)}/invite/${inv.token}` }) };
}

export async function copyAllPending(actor: SessionAdmin, meta: Meta, deps: SeatDeps = {}) {
  const ch = await scope(actor);
  const pending = await db.member.findMany({ where: { chapterId: ch.id, status: "INVITED" }, orderBy: { name: "asc" } });
  const blocks: string[] = [];
  for (const m of pending) {
    const inv = await db.$transaction((tx) => issueInvite(tx, m.id, deps.now ?? new Date()));
    blocks.push(`${m.name} <${m.email}>\n${inviteMessageText({ firstName: firstName(m.name), chapterName: ch.name, link: `${originOf(deps)}/invite/${inv.token}` })}`);
  }
  if (pending.length) await audit(db, { actorId: actor.id, action: "seat.invites_copied_all", entity: "chapter", entityId: ch.id, after: { count: pending.length }, ip: meta.ip, userAgent: meta.userAgent });
  return { text: blocks.join("\n\n"), count: pending.length };
}

async function deactivate(actor: SessionAdmin, memberId: string, from: "INVITED" | "ACTIVE", action: string, meta: Meta) {
  const ch = await scope(actor);
  const m = await ownMember(ch.id, memberId);
  if (m.status !== from) throw new HttpError(409, from === "INVITED" ? "Only an invited student can be revoked." : "Only an active student can be removed.");
  await db.$transaction(async (tx) => {
    await tx.member.update({ where: { id: m.id }, data: { status: "DEACTIVATED", deactivatedAt: new Date() } }); // soft delete: the record and its certificates stay
    await tx.invite.deleteMany({ where: { memberId: m.id } });
    await tx.memberSession.deleteMany({ where: { memberId: m.id } }); // signed out at once
    await audit(tx, { actorId: actor.id, action, entity: "member", entityId: m.id, before: { status: m.status }, after: { status: "DEACTIVATED" }, ip: meta.ip, userAgent: meta.userAgent });
  });
}

export const revokeInvite = (actor: SessionAdmin, memberId: string, meta: Meta) => deactivate(actor, memberId, "INVITED", "seat.revoke", meta);
export const removeStudent = (actor: SessionAdmin, memberId: string, meta: Meta) => deactivate(actor, memberId, "ACTIVE", "seat.remove", meta);

/** "Fix email" for a bounced invite: new address, old link dead, new invite email. */
export async function fixEmail(actor: SessionAdmin, memberId: string, rawEmail: string, meta: Meta, deps: SeatDeps = {}) {
  const ch = await scope(actor);
  const m = await ownMember(ch.id, memberId);
  if (m.status !== "INVITED") throw new HttpError(409, "Only an invited student's email can be fixed.");
  const { email } = newEmailSchema.parse({ email: rawEmail });
  const emailKey = normaliseEmail(email);
  const other = await db.member.findUnique({ where: { emailKey } });
  if (other && other.id !== m.id) throw new HttpError(409, MSG_TAKEN, { fields: { email: MSG_TAKEN } });
  const invite = await db.$transaction(async (tx) => {
    await tx.member.update({ where: { id: m.id }, data: { email, emailKey } });
    const inv = await issueInvite(tx, m.id, deps.now ?? new Date());
    await audit(tx, { actorId: actor.id, action: "seat.fix_email", entity: "member", entityId: m.id, before: { email: m.email }, after: { email }, ip: meta.ip, userAgent: meta.userAgent });
    return inv;
  });
  const r = await sendInviteEmail(deps, { id: m.id, name: m.name, email }, ch.name, invite);
  return { emailSent: r.sent, emailProblem: r.sent ? undefined : r.reason };
}

export type ImportResult = { added: number; emailsSent: number; skipped: { line: number; message: string }[]; fileError?: string };

/**
 * Import CSV (canvas 20): checks the file, then adds each valid row exactly like "Add student" (free seat, no duplicates, invite email).
 * Rows that cannot be added are reported by line and never stop the rest; nothing is added past the free seats.
 */
export async function importStudents(actor: SessionAdmin, file: { name: string; type: string; bytes: Uint8Array }, meta: Meta, deps: SeatDeps = {}): Promise<ImportResult> {
  const ch = await scope(actor);
  const check = checkCsvUpload(file);
  if (!check.ok) return { added: 0, emailsSent: 0, skipped: [], fileError: check.error };
  const parsed = parseStudentCsv(new TextDecoder().decode(file.bytes));
  if (parsed.fileError) return { added: 0, emailsSent: 0, skipped: [], fileError: parsed.fileError };
  const skipped = [...parsed.errors];
  let added = 0;
  let emailsSent = 0;
  let stopped: string | null = null;
  for (const row of parsed.rows) {
    if (stopped) {
      skipped.push({ line: row.line, message: stopped });
      continue;
    }
    try {
      const r = await addStudent(actor, { name: row.name, email: row.email }, meta, deps);
      added++;
      if (r.emailSent) emailsSent++;
    } catch (e) {
      if (!(e instanceof HttpError)) throw e;
      skipped.push({ line: row.line, message: e.publicMessage });
      if (/free seat|has ended/i.test(e.publicMessage)) stopped = e.publicMessage; // the rest would fail the same way
    }
  }
  skipped.sort((a, b) => a.line - b.line);
  await audit(db, { actorId: actor.id, action: "seat.import", entity: "chapter", entityId: ch.id, after: { added, emailsSent, skipped: skipped.length }, ip: meta.ip, userAgent: meta.userAgent });
  return { added, emailsSent, skipped };
}

/** The college admin's own seat list as CSV (Name, Email, Status). The list is scoped to their chapter, as on screen. */
export async function seatsCsv(actor: SessionAdmin): Promise<string> {
  const { seats } = await listSeats(actor);
  return toCsv(["Name", "Email", "Status"], seats.map((s) => [s.name, s.email, s.status]));
}
