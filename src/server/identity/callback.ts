import "server-only";
import { fromApple, fromGithub, fromGoogle, fromMicrosoft, type GithubEmail, type GoogleRaw, type MicrosoftRaw } from "./profile";
import { signInWithProfile } from "./service";

/** Pages for M1 (DECISIONS DC-010, DC-011). `home` is the signed-in landing until the student Home arrives in M3. */
export const SIGN_IN_PATHS = {
  home: "/sign-in",
  pending: "/sign-in/pending", // canvas 06 "Not enrolled yet"
  blocked: "/sign-in/blocked", // canvas 06 "Account deactivated" (and identity conflicts)
  firstTime: "/sign-in/first-time", // canvas 02
  otherDevice: "/sign-in/other-device", // canvas 07
} as const;

/** One-shot note for the next page, carried in a short-lived encrypted cookie (never in the URL). */
export type Flash = { kind: "not_enrolled" | "invite_mismatch" | "deactivated" | "conflict" | "chapter_not_started" | "chapter_expired" | "chapter_suspended"; email?: string | null; at?: string; chapter?: string };

export type CallbackInput =
  | { provider: "google"; raw: GoogleRaw; inviteToken?: string | null }
  | { provider: "microsoft"; raw: MicrosoftRaw; inviteToken?: string | null }
  | { provider: "apple"; raw: { sub: string; email: string | null; emailVerified: boolean }; inviteToken?: string | null }
  | { provider: "github"; raw: { id: number | string }; accessToken?: string | null; inviteToken?: string | null };

export type CallbackDeps = { fetchGithubEmails: (accessToken: string) => Promise<GithubEmail[]> };
export type CallbackResult = { redirect: string; sessionToken?: string; takeoverTicket?: string; flash?: Flash };

/** Auth.js does not check GitHub's `verified` flag, so we read the address list ourselves (DC-006). */
export async function fetchGithubEmails(accessToken: string): Promise<GithubEmail[]> {
  const res = await fetch("https://api.github.com/user/emails", { headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/vnd.github+json", "User-Agent": "dos-club-one" } });
  if (!res.ok) return [];
  const body: unknown = await res.json();
  return Array.isArray(body) ? (body as GithubEmail[]) : [];
}

export async function handleProviderCallback(input: CallbackInput, deps: CallbackDeps = { fetchGithubEmails }, ctx: { ip?: string | null; userAgent?: string | null; currentSessionToken?: string | null; kind?: "WEB" | "PHONE" } = {}, now?: Date): Promise<CallbackResult> {
  const profile =
    input.provider === "google"
      ? fromGoogle(input.raw)
      : input.provider === "microsoft"
        ? fromMicrosoft(input.raw)
        : input.provider === "apple"
          ? fromApple(input.raw)
          : fromGithub(input.raw.id, input.accessToken ? await deps.fetchGithubEmails(input.accessToken) : []);

  const r = await signInWithProfile(profile, input.inviteToken, { ...ctx, now });
  const { outcome } = r;
  if (r.chapterBlock) return { redirect: SIGN_IN_PATHS.blocked, flash: { kind: `chapter_${r.chapterBlock.reason}`, chapter: r.chapterBlock.chapterName, at: r.chapterBlock.on, email: profile.email } };
  switch (outcome.kind) {
    case "signed_in":
      if (r.takeoverTicket) return { redirect: SIGN_IN_PATHS.otherDevice, takeoverTicket: r.takeoverTicket };
      return { redirect: r.registered ? SIGN_IN_PATHS.home : SIGN_IN_PATHS.firstTime, sessionToken: r.sessionToken };
    case "needs_approval":
      // A forwarded invite goes back to the invite page, which says "this is a different account" (DC-008, canvas 05).
      if (outcome.reason === "invite_email_mismatch" && input.inviteToken) return { redirect: `${SIGN_IN_PATHS.home}?invite=${encodeURIComponent(input.inviteToken)}`, flash: { kind: "invite_mismatch", email: profile.email } };
      return { redirect: SIGN_IN_PATHS.pending, flash: { kind: "not_enrolled", email: profile.email } }; // same card for every reason (I01, I15)
    case "blocked":
      return { redirect: SIGN_IN_PATHS.blocked, flash: { kind: "deactivated", email: profile.email, at: r.deactivatedAt?.toISOString() } };
    case "refused":
      return { redirect: SIGN_IN_PATHS.blocked, flash: { kind: "conflict", email: profile.email } };
  }
}
