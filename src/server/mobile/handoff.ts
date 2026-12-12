import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { decrypt, encrypt } from "@/server/auth/crypto";

// DC-265: the phone signs in through the system browser. After the normal web sign-in the server hands the app a short code;
// the app swaps it for a session together with the PKCE verifier (RFC 7636, method S256), so a code seen by another app is useless.
export const HANDOFF_MS = 2 * 60 * 1000;

const CHALLENGE_RE = /^[A-Za-z0-9_-]{43}$/; // base64url of a SHA-256 digest, no padding
const VERIFIER_RE = /^[A-Za-z0-9._~-]{43,128}$/; // RFC 7636 section 4.1

export const challengeOf = (verifier: string): string => createHash("sha256").update(verifier).digest("base64url");
export const validChallenge = (c: unknown): c is string => typeof c === "string" && CHALLENGE_RE.test(c);

/** [purpose] marks a code that may only be used for that one thing (for example "reminder"); a plain code can only be swapped for a session. */
export function createHandoffCode(memberId: string, challenge: string, now = new Date(), purpose?: string): string {
  return encrypt(JSON.stringify({ m: memberId, c: challenge, exp: now.getTime() + HANDOFF_MS, ...(purpose ? { p: purpose } : {}) }));
}

/** The member the code was made for, when the verifier matches the challenge and the code is still fresh; otherwise null. */
export function redeemHandoffCode(code: string | null | undefined, verifier: string | null | undefined, now = new Date(), purpose?: string): string | null {
  if (!code || code.length > 800 || !verifier || !VERIFIER_RE.test(verifier)) return null;
  try {
    const p = JSON.parse(decrypt(code)) as { m?: unknown; c?: unknown; exp?: unknown; p?: unknown };
    if (p.p !== purpose) return null; // a reminder code never opens a session, and a session code never saves a reminder
    if (typeof p.m !== "string" || typeof p.c !== "string" || typeof p.exp !== "number" || p.exp <= now.getTime()) return null;
    const a = Buffer.from(challengeOf(verifier));
    const b = Buffer.from(p.c);
    return a.length === b.length && timingSafeEqual(a, b) ? p.m : null;
  } catch {
    return null;
  }
}
