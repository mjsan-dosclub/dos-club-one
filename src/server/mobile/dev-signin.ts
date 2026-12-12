import "server-only";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createHandoffCode } from "./handoff";
import type { MobileOutcome } from "./outcome";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** DC-286: lets the Android emulator sign in without Google, Microsoft or GitHub. Returns the fake member's email only when ALL hold: not production, the request is to localhost, DEV_SIGN_IN_EMAIL is set and is a fake @example.test address. */
export function devSignInEmail(requestUrl: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const email = env.DEV_SIGN_IN_EMAIL?.trim();
  if (!email || env.NODE_ENV === "production" || !/^[^@\s]+@example\.test$/i.test(email)) return null;
  try {
    return LOCAL_HOSTS.has(new URL(requestUrl).hostname) ? email : null;
  } catch {
    return null;
  }
}

/** Same words the app already understands after a real sign-in; the member must already exist (fake data only). */
export async function devSignInOutcome(email: string, challenge: string, now = new Date()): Promise<MobileOutcome> {
  const m = await db.member.findUnique({ where: { emailKey: normaliseEmail(email) }, select: { id: true, status: true, registeredAt: true } });
  if (!m) return { status: "not_enrolled" };
  if (m.status === "DEACTIVATED") return { status: "deactivated" };
  return { status: m.registeredAt ? "ok" : "first_time", code: createHandoffCode(m.id, challenge, now) };
}
