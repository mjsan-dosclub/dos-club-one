import "server-only";
import { fromGithub, fromGoogle, fromMicrosoft, type GithubEmail, type GoogleRaw, type MicrosoftRaw } from "./profile";
import { signInWithProfile } from "./service";

/** Pages added for M1 (DECISIONS DC-010). `home` is the signed-in landing until the student Home arrives in M3. */
export const SIGN_IN_PATHS = { home: "/sign-in", pending: "/sign-in/pending", blocked: "/sign-in/blocked" } as const;

export type CallbackInput =
  | { provider: "google"; raw: GoogleRaw; inviteToken?: string | null }
  | { provider: "microsoft"; raw: MicrosoftRaw; inviteToken?: string | null }
  | { provider: "github"; raw: { id: number | string }; accessToken?: string | null; inviteToken?: string | null };

export type CallbackDeps = { fetchGithubEmails: (accessToken: string) => Promise<GithubEmail[]> };
export type CallbackResult = { redirect: string; sessionToken?: string };

/** Auth.js does not check GitHub's `verified` flag, so we read the address list ourselves (DC-006). */
export async function fetchGithubEmails(accessToken: string): Promise<GithubEmail[]> {
  const res = await fetch("https://api.github.com/user/emails", { headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/vnd.github+json", "User-Agent": "dos-club-one" } });
  if (!res.ok) return [];
  const body: unknown = await res.json();
  return Array.isArray(body) ? (body as GithubEmail[]) : [];
}

export async function handleProviderCallback(input: CallbackInput, deps: CallbackDeps = { fetchGithubEmails }, ctx: { ip?: string | null; userAgent?: string | null } = {}): Promise<CallbackResult> {
  const profile =
    input.provider === "google"
      ? fromGoogle(input.raw)
      : input.provider === "microsoft"
        ? fromMicrosoft(input.raw)
        : fromGithub(input.raw.id, input.accessToken ? await deps.fetchGithubEmails(input.accessToken) : []);

  const { outcome, sessionToken } = await signInWithProfile(profile, input.inviteToken, ctx);
  switch (outcome.kind) {
    case "signed_in":
      return { redirect: SIGN_IN_PATHS.home, sessionToken };
    case "needs_approval":
      return { redirect: SIGN_IN_PATHS.pending }; // same screen for every reason (I01, I15)
    case "blocked":
    case "refused":
      return { redirect: SIGN_IN_PATHS.blocked };
  }
}
