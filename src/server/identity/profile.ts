// Maps raw provider profiles to ProviderProfile (I03: never trust an unverified provider email).
// Evidence: @auth/core 0.41.3 providers/google.d.ts (email_verified, sub), providers/github.js (takes the primary email
// from /user/emails WITHOUT checking `verified`, so we re-check), providers/microsoft-entra-id.js (id = profile.sub, no verified flag).
import type { ProviderProfile } from "./resolve";

export type GoogleRaw = { sub: string; email?: string; email_verified?: boolean };
export type GithubEmail = { email: string; primary: boolean; verified: boolean };
export type MicrosoftRaw = { sub: string; email?: string };

export function fromGoogle(p: GoogleRaw): ProviderProfile {
  return { provider: "google", providerUserId: p.sub, email: p.email ?? null, emailVerified: p.email_verified === true };
}

/** `id` is GitHub's numeric user ID (not the login name, I09). Only a primary AND verified address counts. */
export function fromGithub(id: number | string, emails: GithubEmail[]): ProviderProfile {
  const e = emails.find((x) => x.primary && x.verified);
  return { provider: "github", providerUserId: String(id), email: e?.email ?? null, emailVerified: !!e };
}

/** Microsoft sends no verified-email flag, so its email alone is never trusted (DC-006). The one exception is claiming an invite link (DC-365). */
export function fromMicrosoft(p: MicrosoftRaw): ProviderProfile {
  return { provider: "microsoft", providerUserId: p.sub, email: p.email ?? null, emailVerified: false };
}

/** `p` comes from a token already checked against Apple's keys (DC-372). A hidden "relay" address simply matches no member. */
export function fromApple(p: { sub: string; email: string | null; emailVerified: boolean }): ProviderProfile {
  return { provider: "apple", providerUserId: p.sub, email: p.email, emailVerified: p.emailVerified };
}
