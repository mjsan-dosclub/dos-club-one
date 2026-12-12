import "server-only";
import { decrypt, encrypt } from "@/server/auth/crypto";
import { validChallenge } from "./handoff";

// DC-265: what the server remembers, in an encrypted short-lived cookie, while the student signs in through the system browser.
export const MOBILE_FLOW_COOKIE = "dos_mobile_flow";
export const MOBILE_FLOW_MS = 10 * 60 * 1000;
export const APP_SCHEME = "com.descienceosclub.one"; // DC-267
export const MOBILE_PROVIDERS = { google: "google", microsoft: "microsoft-entra-id", github: "github" } as const;
export type MobileProvider = keyof typeof MOBILE_PROVIDERS;

const STATE_RE = /^[A-Za-z0-9_-]{16,128}$/;
export const validState = (s: unknown): s is string => typeof s === "string" && STATE_RE.test(s);

export const encodeFlow = (challenge: string, state: string, now = new Date()): string => encrypt(JSON.stringify({ c: challenge, s: state, exp: now.getTime() + MOBILE_FLOW_MS }));

export function decodeFlow(raw: string | null | undefined, now = new Date()): { challenge: string; state: string } | null {
  if (!raw || raw.length > 600) return null;
  try {
    const p = JSON.parse(decrypt(raw)) as { c?: unknown; s?: unknown; exp?: unknown };
    return validChallenge(p.c) && validState(p.s) && typeof p.exp === "number" && p.exp > now.getTime() ? { challenge: p.c, state: p.s } : null;
  } catch {
    return null;
  }
}
