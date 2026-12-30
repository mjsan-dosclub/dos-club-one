// Student identity resolution (scenarios I01, I03, I04, I07, I08, I10). Pure logic: no database, no network.
// The caller supplies the lookups, so every rule is unit-testable. Provider emails are never trusted unless verified.

export type Provider = "google" | "microsoft" | "github" | "apple";

export type ProviderProfile = {
  provider: Provider;
  providerUserId: string; // the provider's permanent user ID, never the email (I07)
  email: string | null;
  emailVerified: boolean; // as reported by the provider (I03)
};

export type Member = { memberId: string; email: string; active: boolean };

export type Lookups = {
  /** Member already linked to this provider identity (provider + permanent ID), or null. */
  linkedMemberId: (provider: Provider, providerUserId: string) => string | null;
  /** Enrolled member by normalised email, or null. */
  enrolledByEmail: (normalisedEmail: string) => Member | null;
  member: (memberId: string) => Member | null;
  /** True if the member already has an identity linked for this provider (I07). */
  memberHasProvider: (memberId: string, provider: Provider) => boolean;
};

/** `inviteMemberId` is set only after the caller has checked the one-time invite token (valid, unexpired, unused). */
export type Attempt = { profile: ProviderProfile; inviteMemberId?: string | null };

export type Outcome =
  | { kind: "signed_in"; memberId: string; linkNew: boolean }
  | { kind: "blocked"; reason: "deactivated" }
  | { kind: "needs_approval"; reason: "not_enrolled" | "email_unverified" | "provider_already_linked" | "invite_email_mismatch" } // UI text is the same for both (I01, I15)
  | { kind: "refused"; reason: "identity_belongs_to_other_member"; escalateTo: "super_admin" }; // I10

/** I04: match on a normalised email; the stored value stays as typed. Gmail ignores dots and +tags; googlemail.com is gmail.com. */
export function normaliseEmail(raw: string): string {
  const s = raw.trim().toLowerCase();
  const at = s.lastIndexOf("@");
  if (at < 1) return s;
  let local = s.slice(0, at);
  let domain = s.slice(at + 1);
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") local = local.split("+")[0]!.replace(/\./g, "");
  return `${local}@${domain}`;
}

export function resolveIdentity(attempt: Attempt, l: Lookups): Outcome {
  const { profile, inviteMemberId } = attempt;

  // 1. Provider ID first (I07, I08). Email is not consulted for an identity that is already linked.
  const linked = l.linkedMemberId(profile.provider, profile.providerUserId);
  if (linked) {
    if (inviteMemberId && inviteMemberId !== linked) return { kind: "refused", reason: "identity_belongs_to_other_member", escalateTo: "super_admin" };
    const m = l.member(linked);
    if (!m || !m.active) return { kind: "blocked", reason: "deactivated" };
    return { kind: "signed_in", memberId: linked, linkNew: false };
  }

  // 2. First sign-in with a valid invite (I03, OQ-6): the invite is not enough on its own, because it can be forwarded.
  // The provider must also report a verified email equal to the invited member's email; otherwise the college admin decides.
  // DC-365 (owner): Microsoft sends no verified flag, but with an invite link its email is accepted when it is the invited one.
  if (inviteMemberId) {
    const m = l.member(inviteMemberId);
    if (!m || !m.active) return { kind: "blocked", reason: "deactivated" };
    if (!profile.email || (!profile.emailVerified && profile.provider !== "microsoft") || normaliseEmail(profile.email) !== normaliseEmail(m.email)) return { kind: "needs_approval", reason: "invite_email_mismatch" };
    return { kind: "signed_in", memberId: m.memberId, linkNew: true };
  }

  // 3. First sign-in by enrolled email: only if the provider verified it (I03).
  if (profile.email && profile.emailVerified) {
    const m = l.enrolledByEmail(normaliseEmail(profile.email));
    if (m) {
      if (!m.active) return { kind: "blocked", reason: "deactivated" };
      // I07: a different identity from the same provider for an already-linked member cannot enter by email; admin approves.
      if (l.memberHasProvider(m.memberId, profile.provider)) return { kind: "needs_approval", reason: "provider_already_linked" };
      return { kind: "signed_in", memberId: m.memberId, linkNew: true };
    }
    return { kind: "needs_approval", reason: "not_enrolled" };
  }

  // 4. Anything else waits for the college admin (I01).
  return { kind: "needs_approval", reason: profile.email && !profile.emailVerified ? "email_unverified" : "not_enrolled" };
}
