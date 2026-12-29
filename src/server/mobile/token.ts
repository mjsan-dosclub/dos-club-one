import "server-only";
import { db } from "@/lib/db";
import { createMemberSession, resolveMemberSession, type ResolvedMemberSession } from "@/server/identity/session";
import { sha256Hex } from "@/server/auth/crypto";
import { redeemHandoffCode } from "./handoff";
import { ownMembershipEnded } from "./membership";

// DC-265 and DC-269: the phone holds the same kind of opaque session token the web cookie holds (one.member_sessions, one active
// session per member), sent as `Authorization: Bearer`. Owner answer 13 Dec 2026: lasts 30 days, renewed on each use.
export const MOBILE_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const RENEW_AFTER_MS = 60 * 60 * 1000; // write the new expiry at most once an hour
type Ctx = { ip?: string | null; userAgent?: string | null; now?: Date };

/** SEC: a handoff code gives one session, once. The first swap writes a row keyed by the code's hash; the key is unique, so a second (or a racing) swap of the same code fails. A code only lives HANDOFF_MS, so rows older than a few minutes are swept. */
async function claimHandoffCode(code: string, now: Date): Promise<boolean> {
  await db.rateLimit.deleteMany({ where: { key: { startsWith: "handoff-used:" }, windowStart: { lt: new Date(now.getTime() - 10 * 60 * 1000) } } });
  try {
    await db.rateLimit.create({ data: { key: `handoff-used:${sha256Hex(code)}`, count: 1, windowStart: now } });
    return true;
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return false;
    throw e;
  }
}

/** Swaps a handoff code and its PKCE verifier for a phone session. Null when the code is wrong or old, or the member is deactivated. */
export async function exchangeHandoff(code: string | null | undefined, verifier: string | null | undefined, ctx: Ctx = {}): Promise<{ token: string; expiresAt: Date } | null> {
  const now = ctx.now ?? new Date();
  const memberId = redeemHandoffCode(code, verifier, now);
  if (!memberId) return null;
  const m = await db.member.findUnique({ where: { id: memberId }, select: { status: true } });
  if (!m || m.status === "DEACTIVATED") return null;
  if (!(await claimHandoffCode(code!, now))) return null;
  const token = await createMemberSession(memberId, { ...ctx, now, ttlMs: MOBILE_SESSION_MS, fromHandoff: true, kind: "PHONE" });
  return { token, expiresAt: new Date(now.getTime() + MOBILE_SESSION_MS) };
}

/** Same checks as the web (deactivation, chapter block, expiry) and then pushes the expiry out to 30 days from now. */
export async function resolveMobileSession(token: string | null | undefined, now = new Date()): Promise<ResolvedMemberSession | null> {
  const r = await resolveMemberSession(token, now);
  if (!r || (await ownMembershipEnded(r.memberId, now))) return null;
  const id = sha256Hex(token!);
  const row = await db.memberSession.findUnique({ where: { id }, select: { expiresAt: true } });
  const want = now.getTime() + MOBILE_SESSION_MS;
  if (row && want - row.expiresAt.getTime() > RENEW_AFTER_MS) await db.memberSession.update({ where: { id }, data: { expiresAt: new Date(want) } });
  return r;
}

export function bearerToken(req: Request): string | null {
  const m = /^Bearer ([^\s]{1,200})$/i.exec(req.headers.get("authorization") ?? "");
  return m ? m[1]! : null;
}
