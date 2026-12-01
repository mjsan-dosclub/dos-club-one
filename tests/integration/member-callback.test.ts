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
    expect(r).toEqual({ redirect: SIGN_IN_PATHS.pending });
  });

  it("I01 Google verified and enrolled signs in and returns a session token", async () => {
    const m = await member("asha@college.example.test");
    const r = await handleProviderCallback({ provider: "google", raw: { sub: "g-1", email: "asha@college.example.test", email_verified: true } }, { fetchGithubEmails: noGithub });
    expect(r.redirect).toBe(SIGN_IN_PATHS.home);
    expect((await resolveMemberSession(r.sessionToken))?.memberId).toBe(m.id);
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
    expect(blocked).toEqual({ redirect: SIGN_IN_PATHS.pending });
    const ok = await handleProviderCallback(
      { provider: "github", raw: { id: 4242 }, accessToken: "gh-token" },
      { fetchGithubEmails: async () => [{ email: "asha@college.example.test", primary: true, verified: true }] },
    );
    expect(ok.redirect).toBe(SIGN_IN_PATHS.home);
    expect((await db.identityLink.findFirstOrThrow({ where: { memberId: m.id } })).providerUserId).toBe("4242");
  });

  it("I03 Microsoft never trusts its email: an enrolled email alone goes to approval", async () => {
    await member("asha@college.example.test");
    const r = await handleProviderCallback({ provider: "microsoft", raw: { sub: "ms-1", email: "asha@college.example.test" } }, { fetchGithubEmails: noGithub });
    expect(r).toEqual({ redirect: SIGN_IN_PATHS.pending });
  });

  it("I14 a deactivated member is sent to the blocked screen with no session", async () => {
    await member("gone@example.test", "DEACTIVATED");
    const r = await handleProviderCallback({ provider: "google", raw: { sub: "g-9", email: "gone@example.test", email_verified: true } }, { fetchGithubEmails: noGithub });
    expect(r).toEqual({ redirect: SIGN_IN_PATHS.blocked });
  });

  it("I10 an identity already linked to another member is refused and sent to the blocked screen", async () => {
    const a = await member("a@example.test", "ACTIVE");
    await db.identityLink.create({ data: { memberId: a.id, provider: "GOOGLE", providerUserId: "g-a" } });
    const b = await member("b@example.test");
    const { createHash } = await import("node:crypto");
    await db.invite.create({ data: { memberId: b.id, tokenHash: createHash("sha256").update("tok").digest("hex"), expiresAt: new Date(Date.now() + 864e5) } });
    const r = await handleProviderCallback({ provider: "google", raw: { sub: "g-a", email: "b@example.test", email_verified: true }, inviteToken: "tok" }, { fetchGithubEmails: noGithub });
    expect(r).toEqual({ redirect: SIGN_IN_PATHS.blocked });
  });
});
