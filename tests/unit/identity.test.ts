import { describe, it, expect } from "vitest";
import { normaliseEmail, resolveIdentity, type Lookups, type Member, type ProviderProfile } from "../../src/server/identity/resolve";

const asha: Member = { memberId: "m1", email: "Asha.K@college.example.test", active: true };
const ravi: Member = { memberId: "m2", email: "ravi@example.test", active: true };
const gone: Member = { memberId: "m3", email: "gone@example.test", active: false };
const members = [asha, ravi, gone];
const links = new Map<string, string>([["google:g-ravi", "m2"], ["github:gh-gone", "m3"]]);
const lookups: Lookups = {
  linkedMemberId: (p, id) => links.get(`${p}:${id}`) ?? null,
  enrolledByEmail: (e) => members.find((m) => normaliseEmail(m.email) === e) ?? null,
  member: (id) => members.find((m) => m.memberId === id) ?? null,
  memberHasProvider: (id, p) => [...links].some(([k, v]) => v === id && k.startsWith(`${p}:`)),
};
const prof = (o: Partial<ProviderProfile> = {}): ProviderProfile => ({ provider: "google", providerUserId: "g-new", email: null, emailVerified: false, ...o });

describe("identity resolution", () => {
  it("I01 personal Gmail that is not enrolled waits for the college admin", () => {
    expect(resolveIdentity({ profile: prof({ email: "someone@gmail.com", emailVerified: true }) }, lookups)).toEqual({ kind: "needs_approval", reason: "not_enrolled" });
  });
  it("I01 enrolled verified email signs in and links the identity", () => {
    expect(resolveIdentity({ profile: prof({ email: "asha.k@college.example.test", emailVerified: true }) }, lookups)).toEqual({ kind: "signed_in", memberId: "m1", linkNew: true });
  });
  it("I03 unverified provider email never matches, even if it equals an enrolled email", () => {
    expect(resolveIdentity({ profile: prof({ email: "ravi@example.test", emailVerified: false }) }, lookups)).toEqual({ kind: "needs_approval", reason: "email_unverified" });
  });
  it("I03 a valid invite plus the invited email, verified by the provider, signs in and links", () => {
    expect(resolveIdentity({ profile: prof({ email: "Asha.K@college.example.test", emailVerified: true }), inviteMemberId: "m1" }, lookups)).toEqual({ kind: "signed_in", memberId: "m1", linkNew: true });
  });
  it("I03 a forwarded invite does not work: a different verified email goes to admin approval (OQ-6)", () => {
    expect(resolveIdentity({ profile: prof({ email: "other@x.test", emailVerified: true }), inviteMemberId: "m1" }, lookups)).toEqual({ kind: "needs_approval", reason: "invite_email_mismatch" });
  });
  it("I03 an invite with an unverified or missing provider email goes to admin approval (OQ-6)", () => {
    expect(resolveIdentity({ profile: prof({ email: "asha.k@college.example.test", emailVerified: false }), inviteMemberId: "m1" }, lookups)).toEqual({ kind: "needs_approval", reason: "invite_email_mismatch" });
    expect(resolveIdentity({ profile: prof(), inviteMemberId: "m1" }, lookups)).toEqual({ kind: "needs_approval", reason: "invite_email_mismatch" });
  });
  it("I03 Microsoft may claim an invite when its email is the invited one, and only then (DC-365)", () => {
    const ms = (email: string | null) => prof({ provider: "microsoft", providerUserId: "ms-new", email, emailVerified: false });
    expect(resolveIdentity({ profile: ms("asha.k@college.example.test"), inviteMemberId: "m1" }, lookups)).toEqual({ kind: "signed_in", memberId: "m1", linkNew: true });
    for (const email of ["other@x.test", null]) expect(resolveIdentity({ profile: ms(email), inviteMemberId: "m1" }, lookups)).toEqual({ kind: "needs_approval", reason: "invite_email_mismatch" });
    expect(resolveIdentity({ profile: ms("asha.k@college.example.test") }, lookups)).toEqual({ kind: "needs_approval", reason: "email_unverified" }); // no invite: still never trusted
  });
  it("I04 Gmail dots, plus tags and googlemail.com normalise; other domains only lowercase", () => {
    expect(normaliseEmail("A.b+news@Gmail.com")).toBe("ab@gmail.com");
    expect(normaliseEmail("ab@googlemail.com")).toBe("ab@gmail.com");
    expect(normaliseEmail("A.b+x@College.test")).toBe("a.b+x@college.test");
  });
  it("I07 a linked identity wins over email; a new person with the same email gets a different ID and cannot enter", () => {
    expect(resolveIdentity({ profile: prof({ providerUserId: "g-ravi", email: "changed@x.test", emailVerified: true }) }, lookups)).toEqual({ kind: "signed_in", memberId: "m2", linkNew: false });
    expect(resolveIdentity({ profile: prof({ providerUserId: "g-stranger", email: "ravi@example.test", emailVerified: true }) }, lookups)).toEqual({ kind: "needs_approval", reason: "provider_already_linked" });
  });
  it("I10 an identity linked to one member cannot be claimed for another; Super Admin is told", () => {
    expect(resolveIdentity({ profile: prof({ providerUserId: "g-ravi" }), inviteMemberId: "m1" }, lookups)).toEqual({ kind: "refused", reason: "identity_belongs_to_other_member", escalateTo: "super_admin" });
  });
  it("I14 a deactivated member is blocked at sign-in, by link, invite or email", () => {
    expect(resolveIdentity({ profile: prof({ provider: "github", providerUserId: "gh-gone" }) }, lookups)).toEqual({ kind: "blocked", reason: "deactivated" });
    expect(resolveIdentity({ profile: prof({ email: "gone@example.test", emailVerified: true }) }, lookups)).toEqual({ kind: "blocked", reason: "deactivated" });
    expect(resolveIdentity({ profile: prof(), inviteMemberId: "m3" }, lookups)).toEqual({ kind: "blocked", reason: "deactivated" });
  });
});
