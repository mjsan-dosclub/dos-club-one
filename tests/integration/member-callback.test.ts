import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { handleProviderCallback, SIGN_IN_PATHS } from "@/server/identity/callback";
import { resolveMemberSession } from "@/server/identity/session";

async function member(email: string, status: "INVITED" | "ACTIVE" | "DEACTIVATED" = "INVITED") {
  return db.member.create({ data: { name: "Test Person", email, emailKey: normaliseEmail(email), status } });
}
const noGithub = async () => {
  throw new Error("GitHub emails should not be fetched");
};

beforeEach(async () => {
  await db.$executeRawUnsafe(`TRUNCATE one.member_sessions, one.invites, one.identity_links, one.members CASCADE`);
});

describe("provider callback (maps provider data to a redirect and a session)", () => {
  it("I03 Google with email_verified false goes to the approval screen even for an enrolled email", async () => {
    await member("asha@college.example.test");
    const r = await handleProviderCallback({ provider: "google", raw: { sub: "g-1", email: "asha@college.example.test", email_verified: false } }, { fetchGithubEmails: noGithub });
    expect(r).toMatchObject({ redirect: SIGN_IN_PATHS.pending, flash: { kind: "not_enrolled" } });
  });

  it("I01 Google verified and enrolled signs in; first time goes to registration, later sign-ins go home", async () => {
    const m = await member("asha@college.example.test");
    const r = await handleProviderCallback({ provider: "google", raw: { sub: "g-1", email: "asha@college.example.test", email_verified: true } }, { fetchGithubEmails: noGithub });
    expect(r.redirect).toBe(SIGN_IN_PATHS.firstTime);
    await db.member.update({ where: { id: m.id }, data: { registeredAt: new Date(), mobile: "9000012345", college: "Sample College", courseStartYear: 2026, passOutYear: 2030, degreeId: "deg-1", departmentId: "dep-1" } });
    const later = await handleProviderCallback({ provider: "google", raw: { sub: "g-1", email: "asha@college.example.test", email_verified: true } }, { fetchGithubEmails: noGithub }, { currentSessionToken: r.sessionToken });
    expect(later.redirect).toBe(SIGN_IN_PATHS.home);
    expect((await resolveMemberSession(later.sessionToken))?.memberId).toBe(m.id);
  });

  it("I03 GitHub uses only the primary AND verified address from /user/emails, keyed by the numeric ID (I09)", async () => {
    const m = await member("asha@college.example.test");
    const fetchGithubEmails = async (token: string) => {
      expect(token).toBe("gh-token");
      return [
        { email: "other@x.test", primary: true, verified: false },
        { email: "asha@college.example.test", primary: false, verified: true },
      ];
    };
    const blocked = await handleProviderCallback({ provider: "github", raw: { id: 4242 }, accessToken: "gh-token" }, { fetchGithubEmails });
    expect(blocked).toMatchObject({ redirect: SIGN_IN_PATHS.pending });
    const ok = await handleProviderCallback(
      { provider: "github", raw: { id: 4242 }, accessToken: "gh-token" },
      { fetchGithubEmails: async () => [{ email: "asha@college.example.test", primary: true, verified: true }] },
    );
    expect(ok.redirect).toBe(SIGN_IN_PATHS.firstTime);
    expect((await db.identityLink.findFirstOrThrow({ where: { memberId: m.id } })).providerUserId).toBe("4242");
  });

  it("I03 Microsoft never trusts its email: an enrolled email alone goes to approval", async () => {
    await member("asha@college.example.test");
    const r = await handleProviderCallback({ provider: "microsoft", raw: { sub: "ms-1", email: "asha@college.example.test" } }, { fetchGithubEmails: noGithub });
    expect(r).toMatchObject({ redirect: SIGN_IN_PATHS.pending, flash: { kind: "not_enrolled" } });
  });

  it("I03 Microsoft claims an invite for the invited email, and signs in again later without it (DC-365)", async () => {
    const m = await member("asha@college.example.test");
    const { createHash } = await import("node:crypto");
    await db.invite.create({ data: { memberId: m.id, tokenHash: createHash("sha256").update("tok-ms").digest("hex"), expiresAt: new Date(Date.now() + 864e5) } });
    const raw = { sub: "ms-7", email: "asha@college.example.test" };
    const first = await handleProviderCallback({ provider: "microsoft", raw, inviteToken: "tok-ms" }, { fetchGithubEmails: noGithub });
    expect(first.redirect).toBe(SIGN_IN_PATHS.firstTime);
    expect((await resolveMemberSession(first.sessionToken))?.memberId).toBe(m.id);
    const later = await handleProviderCallback({ provider: "microsoft", raw }, { fetchGithubEmails: noGithub }, { currentSessionToken: first.sessionToken });
    expect((await resolveMemberSession(later.sessionToken))?.memberId).toBe(m.id);
  });

  it("I14 a deactivated member is sent to the blocked screen with no session", async () => {
    await member("gone@example.test", "DEACTIVATED");
    const r = await handleProviderCallback({ provider: "google", raw: { sub: "g-9", email: "gone@example.test", email_verified: true } }, { fetchGithubEmails: noGithub });
    expect(r).toMatchObject({ redirect: SIGN_IN_PATHS.blocked });
  });

  it("I10 an identity already linked to another member is refused and sent to the blocked screen", async () => {
    const a = await member("a@example.test", "ACTIVE");
    await db.identityLink.create({ data: { memberId: a.id, provider: "GOOGLE", providerUserId: "g-a" } });
    const b = await member("b@example.test");
    const { createHash } = await import("node:crypto");
    await db.invite.create({ data: { memberId: b.id, tokenHash: createHash("sha256").update("tok").digest("hex"), expiresAt: new Date(Date.now() + 864e5) } });
    const r = await handleProviderCallback({ provider: "google", raw: { sub: "g-a", email: "b@example.test", email_verified: true }, inviteToken: "tok" }, { fetchGithubEmails: noGithub });
    expect(r).toMatchObject({ redirect: SIGN_IN_PATHS.blocked });
  });

  it("I03 a forwarded invite returns to the invite page with a different-account note (canvas 05, DC-008)", async () => {
    const m = await member("asha@college.example.test");
    const { createHash } = await import("node:crypto");
    await db.invite.create({ data: { memberId: m.id, tokenHash: createHash("sha256").update("tok-fwd").digest("hex"), expiresAt: new Date(Date.now() + 864e5) } });
    const r = await handleProviderCallback({ provider: "google", raw: { sub: "g-x", email: "meena.work@gmail.com", email_verified: true }, inviteToken: "tok-fwd" }, { fetchGithubEmails: noGithub });
    expect(r.redirect).toBe(`${SIGN_IN_PATHS.home}?invite=tok-fwd`);
    expect(r.flash).toEqual({ kind: "invite_mismatch", email: "meena.work@gmail.com" });
    expect(r.sessionToken).toBeUndefined();
  });

  it("I11 signing in while open on another device goes to the other-device prompt with a ticket and no session", async () => {
    await member("asha@college.example.test");
    const p = { provider: "google" as const, raw: { sub: "g-1", email: "asha@college.example.test", email_verified: true } };
    await handleProviderCallback(p, { fetchGithubEmails: noGithub });
    const r = await handleProviderCallback(p, { fetchGithubEmails: noGithub });
    expect(r.redirect).toBe(SIGN_IN_PATHS.otherDevice);
    expect(r.takeoverTicket).toBeTruthy();
    expect(r.sessionToken).toBeUndefined();
  });

  it("I14 the blocked screen is told when access was removed", async () => {
    const m = await member("gone@example.test", "DEACTIVATED");
    const when = new Date("2026-11-12T10:00:00Z");
    await db.member.update({ where: { id: m.id }, data: { deactivatedAt: when } });
    const r = await handleProviderCallback({ provider: "google", raw: { sub: "g-9", email: "gone@example.test", email_verified: true } }, { fetchGithubEmails: noGithub });
    expect(r.flash).toEqual({ kind: "deactivated", email: "gone@example.test", at: when.toISOString() });
  });

  it("SGL-01 a refused sign-in is written to the audit log with its reason and the record id, never an email (DC-366)", async () => {
    const m = await member("asha@college.example.test");
    const { createHash } = await import("node:crypto");
    await db.invite.create({ data: { memberId: m.id, tokenHash: createHash("sha256").update("tok-log").digest("hex"), expiresAt: new Date(Date.now() + 864e5) } });
    const from = (await db.auditLog.findFirst({ orderBy: { id: "desc" }, select: { id: true } }))?.id ?? BigInt(0); // the log is append-only, so read only newer rows
    await handleProviderCallback({ provider: "google", raw: { sub: "g-x", email: "other@x.test", email_verified: true }, inviteToken: "tok-log" }, { fetchGithubEmails: noGithub });
    await handleProviderCallback({ provider: "google", raw: { sub: "g-y", email: "nobody@x.test", email_verified: true } }, { fetchGithubEmails: noGithub });
    const rows = await db.auditLog.findMany({ where: { action: "member.sign_in.refused", id: { gt: from } }, orderBy: { id: "asc" } });
    expect(rows.map((r) => [r.entity, r.entityId, r.actorId, r.reason, r.ip])).toEqual([
      ["member", m.id, null, "Different account: the Google email is not the invited email, or is not verified", null],
      ["member", null, null, "Not on the student list (Google)", null],
    ]);
    expect(JSON.stringify(rows.map((r) => [r.before, r.after, r.reason]))).not.toContain("@");
  });
});
