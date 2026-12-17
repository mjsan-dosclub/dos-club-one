import "server-only";
import { db } from "@/lib/db";
import { studentAccess, todayInIndia, type StudentAccess } from "@/lib/chapter";
import { decrypt, encrypt, randomToken, sha256Hex } from "@/server/auth/crypto";
import { describeUserAgent } from "./user-agent";

export const MEMBER_SESSION_COOKIE = "dos_member_session";
export const TAKEOVER_COOKIE = "dos_takeover";
export const TICKET_MAX_AGE_S = 5 * 60;
// TODO(QUESTION) OQ-8: student session length is not in SCOPE.md. Provisional: the T-Portal admin absolute limit (8 h).
export const MEMBER_SESSION_MS = 8 * 60 * 60 * 1000;
const TOUCH_EVERY_MS = 60 * 1000;
const TICKET_MS = 5 * 60 * 1000;

export type ResolvedMemberSession = { memberId: string; name: string; email: string };
export type ChapterBlock = { reason: "not_started" | "expired" | "suspended"; on?: string; chapterName: string };

type ChapterRow = { name: string; kind: "COLLEGE" | "COMMON"; startsOn: Date; endsOn: Date; seats: number | null; suspendedAt: Date | null; accessUntil?: Date | null } | null;
const d = (x: Date) => x.toISOString().slice(0, 10);

/** Canvas 06: a student of a chapter that has not started, has ended (after the 7-day grace) or is suspended may not use the app. Grace still may. */
export function chapterBlockOf(ch: ChapterRow, now: Date, expiresOn: Date | null = null): ChapterBlock | null {
  if (expiresOn && todayInIndia(now) >= d(expiresOn)) return { reason: "expired", on: d(expiresOn), chapterName: ch?.name ?? "" }; // not kept at the college renewal (DC-203)
  if (!ch) return null; // no chapter = the common chapter, always on
  const a: StudentAccess = studentAccess({ kind: ch.kind, startsOn: d(ch.startsOn), endsOn: d(ch.endsOn), seats: ch.seats, suspended: !!ch.suspendedAt, accessUntil: ch.accessUntil ? d(ch.accessUntil) : null }, todayInIndia(now));
  return a.ok ? null : { reason: a.reason, on: a.on, chapterName: ch.name };
}
export type SessionKind = "WEB" | "PHONE";
type Ctx = { ip?: string | null; userAgent?: string | null; now?: Date; ttlMs?: number; fromHandoff?: boolean; kind?: SessionKind };

/**
 * One row per member and kind (WEB or PHONE, DC-361): one browser and one phone may be signed in together, a second of the same kind replaces the first (I11). When this replaces a session that
 * was still valid, the old token's hash is kept in `previousId` so that device can be told it was signed out elsewhere.
 */
export async function createMemberSession(memberId: string, opts: Ctx = {}) {
  const now = opts.now ?? new Date();
  const token = randomToken();
  const kind = opts.kind ?? "WEB";
  const old = await db.memberSession.findUnique({ where: { memberId_kind: { memberId, kind } }, select: { id: true, expiresAt: true, createdAt: true, previousId: true, replacedAt: true } });
  const replaced = old && old.expiresAt > now;
  // A phone sign-in first makes a short-lived browser session; swapping it for the phone session must not forget which device the browser one replaced.
  const inherit = !!(opts.fromHandoff && replaced && old.previousId && old.replacedAt && now.getTime() - old.createdAt.getTime() < 15 * 60 * 1000);
  const data = {
    id: sha256Hex(token),
    kind,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + (opts.ttlMs ?? MEMBER_SESSION_MS)),
    ip: opts.ip ?? null,
    userAgent: opts.userAgent?.slice(0, 300) ?? null,
    previousId: inherit ? old.previousId : replaced ? old.id : null,
    replacedAt: inherit ? old.replacedAt : replaced ? now : null,
  };
  await db.memberSession.upsert({ where: { memberId_kind: { memberId, kind } }, create: { memberId, ...data }, update: data });
  return token;
}

/** Re-checks the member on every call, so deactivation takes effect on the next request (I14, well inside 60 s). */
export async function resolveMemberSession(token: string | undefined | null, now = new Date()): Promise<ResolvedMemberSession | null> {
  if (!token || token.length > 200) return null;
  const id = sha256Hex(token);
  const s = await db.memberSession.findUnique({ where: { id }, include: { member: { select: { id: true, name: true, email: true, status: true, expiresOn: true, chapter: true } } } });
  if (!s) return null;
  if (s.expiresAt <= now || s.member.status === "DEACTIVATED") {
    await db.memberSession.deleteMany({ where: { id } });
    return null;
  }
  if (chapterBlockOf(s.member.chapter, now, s.member.expiresOn)) return null; // checked on every request; the session is kept so it works again when the chapter does
  if (now.getTime() - s.lastSeenAt.getTime() > TOUCH_EVERY_MS) await db.memberSession.update({ where: { id }, data: { lastSeenAt: now } });
  return { memberId: s.member.id, name: s.member.name, email: s.member.email };
}

export async function endMemberSession(token: string | undefined | null) {
  if (token) await db.memberSession.deleteMany({ where: { id: sha256Hex(token) } });
}

/** For a token that no longer resolves: was it ended because the account was opened on another device? (canvas 06 "Signed in elsewhere") */
export async function sessionEndReason(token: string | undefined | null): Promise<{ kind: "replaced"; at: Date } | null> {
  if (!token || token.length > 200) return null;
  const s = await db.memberSession.findFirst({ where: { previousId: sha256Hex(token), replacedAt: { not: null } }, select: { replacedAt: true } });
  return s?.replacedAt ? { kind: "replaced", at: s.replacedAt } : null;
}

/** For a token that no longer resolves because of the student's chapter: why, so the page can show the blocked card. */
export async function chapterBlockForToken(token: string | undefined | null, now = new Date()): Promise<ChapterBlock | null> {
  if (!token || token.length > 200) return null;
  const s = await db.memberSession.findUnique({ where: { id: sha256Hex(token) }, include: { member: { select: { status: true, expiresOn: true, chapter: true } } } });
  if (!s || s.expiresAt <= now || s.member.status === "DEACTIVATED") return null;
  return chapterBlockOf(s.member.chapter, now, s.member.expiresOn);
}

/** The member a still-valid session token belongs to, even when their chapter is blocked (used for "Remind me by email" on the phone). */
export async function memberIdForToken(token: string | undefined | null, now = new Date()): Promise<string | null> {
  if (!token || token.length > 200) return null;
  const s = await db.memberSession.findUnique({ where: { id: sha256Hex(token) }, select: { memberId: true, expiresAt: true } });
  return s && s.expiresAt > now ? s.memberId : null;
}

/** The still-valid session on another device, as the prompt shows it: browser and system, and when it was last active. */
export async function describeActiveSession(memberId: string, now = new Date(), kind: SessionKind = "WEB"): Promise<{ device: string; lastActiveAt: Date } | null> {
  const s = await db.memberSession.findUnique({ where: { memberId_kind: { memberId, kind } }, select: { userAgent: true, lastSeenAt: true, expiresAt: true } });
  return s && s.expiresAt > now ? { device: describeUserAgent(s.userAgent), lastActiveAt: s.lastSeenAt } : null;
}

/** True when the member already has a valid session that is not `currentToken` (the same browser signing in again is not a conflict). */
export async function hasOtherActiveSession(memberId: string, currentToken: string | null | undefined, now = new Date(), kind: SessionKind = "WEB"): Promise<boolean> {
  const s = await db.memberSession.findUnique({ where: { memberId_kind: { memberId, kind } }, select: { id: true, expiresAt: true } });
  return !!s && s.expiresAt > now && s.id !== (currentToken ? sha256Hex(currentToken) : "");
}

/** Short-lived, tamper-proof note that this browser authenticated as `memberId` and is waiting for "Continue here" (5 min). */
export function createTakeoverTicket(memberId: string, now = new Date()): string {
  return encrypt(JSON.stringify({ m: memberId, exp: now.getTime() + TICKET_MS }));
}

export function readTakeoverTicket(ticket: string | null | undefined, now = new Date()): string | null {
  if (!ticket || ticket.length > 600) return null;
  try {
    const p = JSON.parse(decrypt(ticket)) as { m?: unknown; exp?: unknown };
    return typeof p.m === "string" && typeof p.exp === "number" && p.exp > now.getTime() ? p.m : null;
  } catch {
    return null;
  }
}

/** "Continue here": opens the session on this device and ends the other. Refuses a member who has been deactivated meanwhile. */
export async function completeTakeover(memberId: string, ctx: Ctx = {}): Promise<string | null> {
  const m = await db.member.findUnique({ where: { id: memberId }, select: { status: true } });
  if (!m || m.status === "DEACTIVATED") return null;
  return createMemberSession(memberId, ctx);
}
