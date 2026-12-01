import "server-only";
import { db } from "@/lib/db";
import { randomToken, sha256Hex } from "@/server/auth/crypto";

export const MEMBER_SESSION_COOKIE = "dos_member_session";
// TODO(QUESTION) OQ-8: student session length is not in SCOPE.md. Provisional: the T-Portal admin absolute limit (8 h).
export const MEMBER_SESSION_MS = 8 * 60 * 60 * 1000;
const TOUCH_EVERY_MS = 60 * 1000;

export type ResolvedMemberSession = { memberId: string; name: string; email: string };

/** One row per member (memberId is unique): a new sign-in replaces any earlier session, so only one stays valid (I11). */
export async function createMemberSession(memberId: string, opts: { ip?: string | null; userAgent?: string | null; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  const token = randomToken();
  const data = { id: sha256Hex(token), createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + MEMBER_SESSION_MS), ip: opts.ip ?? null, userAgent: opts.userAgent?.slice(0, 300) ?? null };
  await db.memberSession.upsert({ where: { memberId }, create: { memberId, ...data }, update: data });
  return token;
}

/** Re-checks the member on every call, so deactivation takes effect on the next request (I14, well inside 60 s). */
export async function resolveMemberSession(token: string | undefined | null, now = new Date()): Promise<ResolvedMemberSession | null> {
  if (!token || token.length > 200) return null;
  const id = sha256Hex(token);
  const s = await db.memberSession.findUnique({ where: { id }, include: { member: { select: { id: true, name: true, email: true, status: true } } } });
  if (!s) return null;
  if (s.expiresAt <= now || s.member.status === "DEACTIVATED") {
    await db.memberSession.deleteMany({ where: { id } });
    return null;
  }
  if (now.getTime() - s.lastSeenAt.getTime() > TOUCH_EVERY_MS) await db.memberSession.update({ where: { id }, data: { lastSeenAt: now } });
  return { memberId: s.member.id, name: s.member.name, email: s.member.email };
}

export async function endMemberSession(token: string | undefined | null) {
  if (token) await db.memberSession.deleteMany({ where: { id: sha256Hex(token) } });
}
