import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { sha256Hex } from "@/server/auth/crypto";
import { normaliseEmail, type ProviderProfile } from "@/server/identity/resolve";
import { signInWithProfile } from "@/server/identity/service";
import { resolveMemberSession } from "@/server/identity/session";

const prof = (o: Partial<ProviderProfile> = {}): ProviderProfile => ({ provider: "google", providerUserId: "g-new", email: null, emailVerified: false, ...o });
async function member(email: string, status: "INVITED" | "ACTIVE" | "DEACTIVATED" = "INVITED") {
  return db.member.create({ data: { name: "Test Person", email, emailKey: normaliseEmail(email), status } });
}
async function invite(memberId: string, token: string, expiresAt = new Date(Date.now() + 864e5)) {
  return db.invite.create({ data: { memberId, tokenHash: sha256Hex(token), expiresAt } });
}

beforeEach(async () => {
  await db.$executeRawUnsafe(`TRUNCATE one.member_sessions, one.invites, one.identity_links, one.members CASCADE`);
});

describe("student sign-in service (DB)", () => {
  it("I01 a person who is not enrolled gets no session, no member and no link", async () => {
    const r = await signInWithProfile(prof({ email: "stranger@gmail.com", emailVerified: true }));
    expect(r.outcome).toEqual({ kind: "needs_approval", reason: "not_enrolled" });
    expect(r.sessionToken).toBeUndefined();
    expect(await db.member.count()).toBe(0);
    expect(await db.identityLink.count()).toBe(0);
  });

  it("I01 an enrolled verified email signs in, links the identity, activates the member and opens a session", async () => {
    const m = await member("asha@college.example.test");
    const r = await signInWithProfile(prof({ email: "Asha@College.example.test", emailVerified: true }));
    expect(r.outcome).toMatchObject({ kind: "signed_in", memberId: m.id, linkNew: true });
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).status).toBe("ACTIVE");
    expect(await db.identityLink.count({ where: { memberId: m.id } })).toBe(1);
    expect((await resolveMemberSession(r.sessionToken))?.memberId).toBe(m.id);
  });

  it("I03 a valid invite with the invited verified email signs in and the invite cannot be used again", async () => {
    const m = await member("asha@college.example.test");
    await invite(m.id, "tok-1");
    const r = await signInWithProfile(prof({ email: "asha@college.example.test", emailVerified: true }), "tok-1");
    expect(r.outcome).toMatchObject({ kind: "signed_in", memberId: m.id });
    expect((await db.invite.findFirstOrThrow()).usedAt).not.toBeNull();
    const again = await signInWithProfile(prof({ providerUserId: "g-other", email: "other@x.test", emailVerified: true }), "tok-1");
    expect(again.outcome.kind).toBe("needs_approval");
    expect(await db.identityLink.count()).toBe(1);
  });

  it("I03 a forwarded invite with another verified email goes to approval and the invite is not consumed", async () => {
    const m = await member("asha@college.example.test");
    await invite(m.id, "tok-2");
    const r = await signInWithProfile(prof({ email: "thief@x.test", emailVerified: true }), "tok-2");
    expect(r.outcome).toEqual({ kind: "needs_approval", reason: "invite_email_mismatch" });
    expect(r.sessionToken).toBeUndefined();
    expect((await db.invite.findFirstOrThrow()).usedAt).toBeNull();
    expect(await db.identityLink.count()).toBe(0);
  });

  it("I03 an expired invite is ignored", async () => {
    const m = await member("asha@college.example.test");
    await invite(m.id, "tok-3", new Date(Date.now() - 1000));
    const r = await signInWithProfile(prof({ email: "other@x.test", emailVerified: true }), "tok-3");
    expect(r.outcome).toEqual({ kind: "needs_approval", reason: "not_enrolled" });
  });

  it("I07 a linked identity signs in even after its provider email changed", async () => {
    const m = await member("ravi@example.test", "ACTIVE");
    await db.identityLink.create({ data: { memberId: m.id, provider: "GOOGLE", providerUserId: "g-ravi" } });
    const r = await signInWithProfile(prof({ providerUserId: "g-ravi", email: "changed@x.test", emailVerified: true }));
    expect(r.outcome).toEqual({ kind: "signed_in", memberId: m.id, linkNew: false });
  });

  it("I10 an identity linked to one member cannot be claimed with another member's invite", async () => {
    const a = await member("a@example.test", "ACTIVE");
    const b = await member("b@example.test");
    await db.identityLink.create({ data: { memberId: a.id, provider: "GOOGLE", providerUserId: "g-a" } });
    await invite(b.id, "tok-4");
    const r = await signInWithProfile(prof({ providerUserId: "g-a", email: "b@example.test", emailVerified: true }), "tok-4");
    expect(r.outcome).toEqual({ kind: "refused", reason: "identity_belongs_to_other_member", escalateTo: "super_admin" });
    expect(await db.identityLink.count({ where: { memberId: b.id } })).toBe(0);
  });

  it("I11 signing in again from the same browser keeps one session and does not ask", async () => {
    const m = await member("asha@college.example.test");
    const p = prof({ email: "asha@college.example.test", emailVerified: true });
    const first = await signInWithProfile(p);
    const again = await signInWithProfile(p, null, { currentSessionToken: first.sessionToken });
    expect(again.takeoverTicket).toBeUndefined();
    expect((await resolveMemberSession(again.sessionToken))?.memberId).toBe(m.id);
    expect(await resolveMemberSession(first.sessionToken)).toBeNull();
    expect(await db.memberSession.count({ where: { memberId: m.id } })).toBe(1);
  });

  it("I14 a deactivated member is blocked at sign-in and an open session stops at the next check", async () => {
    const m = await member("asha@college.example.test");
    const p = prof({ email: "asha@college.example.test", emailVerified: true });
    const ok = await signInWithProfile(p);
    expect((await resolveMemberSession(ok.sessionToken))?.memberId).toBe(m.id);
    await db.member.update({ where: { id: m.id }, data: { status: "DEACTIVATED", deactivatedAt: new Date() } });
    expect(await resolveMemberSession(ok.sessionToken)).toBeNull();
    const r = await signInWithProfile(p);
    expect(r.outcome).toEqual({ kind: "blocked", reason: "deactivated" });
    expect(r.sessionToken).toBeUndefined();
  });

  it("I11 a session past its absolute expiry does not resolve", async () => {
    await member("asha@college.example.test");
    const r = await signInWithProfile(prof({ email: "asha@college.example.test", emailVerified: true }));
    const later = new Date(Date.now() + 9 * 60 * 60 * 1000);
    expect(await resolveMemberSession(r.sessionToken, later)).toBeNull();
  });
});
