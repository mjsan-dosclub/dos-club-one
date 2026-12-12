import { describe, it, expect, beforeEach } from "vitest";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { resolveMemberSession, sessionEndReason, createMemberSession, MEMBER_SESSION_MS } from "@/server/identity/session";
import { challengeOf, createHandoffCode, redeemHandoffCode, validChallenge, HANDOFF_MS } from "@/server/mobile/handoff";
import { exchangeHandoff, resolveMobileSession, bearerToken, MOBILE_SESSION_MS } from "@/server/mobile/token";

const VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"; // 43 URL-safe characters (RFC 7636 appendix B example)
const CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url");
const DAY = 86_400_000;

async function member(email = "meena@college.example.test") {
  return db.member.create({ data: { name: "Meena Test", email, emailKey: normaliseEmail(email) } });
}
beforeEach(async () => {
  await db.$executeRawUnsafe(`TRUNCATE one.member_sessions, one.invites, one.identity_links, one.members CASCADE`);
});

describe("PKCE handoff code (DC-265)", () => {
  it("challengeOf is the S256 value, and only well-formed challenges are accepted", () => {
    expect(challengeOf(VERIFIER)).toBe(CHALLENGE);
    expect(validChallenge(CHALLENGE)).toBe(true);
    expect(validChallenge("short")).toBe(false);
    expect(validChallenge(CHALLENGE + "=")).toBe(false);
    expect(validChallenge(`${CHALLENGE.slice(0, 42)}!`)).toBe(false);
  });

  it("the right verifier redeems the code once it is made for that member", () => {
    const code = createHandoffCode("m-1", CHALLENGE);
    expect(redeemHandoffCode(code, VERIFIER)).toBe("m-1");
  });

  it("a wrong verifier, a malformed verifier, a tampered code and an expired code all give nothing", () => {
    const now = new Date("2026-12-13T10:00:00Z");
    const code = createHandoffCode("m-1", CHALLENGE, now);
    expect(redeemHandoffCode(code, "x".repeat(43), now)).toBeNull();
    expect(redeemHandoffCode(code, "short", now)).toBeNull();
    expect(redeemHandoffCode(code.slice(0, -2) + "AA", VERIFIER, now)).toBeNull();
    expect(redeemHandoffCode("not a code", VERIFIER, now)).toBeNull();
    expect(redeemHandoffCode(code, VERIFIER, new Date(now.getTime() + HANDOFF_MS - 1))).toBe("m-1");
    expect(redeemHandoffCode(code, VERIFIER, new Date(now.getTime() + HANDOFF_MS + 1))).toBeNull();
  });
});

describe("phone session (DC-265, DC-269: 30 days renewed on use, one active session)", () => {
  it("exchange gives a token that lasts 30 days, while a web session still lasts 8 hours", async () => {
    const m = await member();
    const now = new Date("2026-12-13T10:00:00Z");
    const r = await exchangeHandoff(createHandoffCode(m.id, CHALLENGE, now), VERIFIER, { now, userAgent: "DOSClubOne/1.0 (Android 15)" });
    expect(r).not.toBeNull();
    expect(r!.expiresAt.getTime() - now.getTime()).toBe(MOBILE_SESSION_MS);
    expect(MOBILE_SESSION_MS).toBe(30 * DAY);
    const web = await createMemberSession(m.id, { now });
    const row = await db.memberSession.findUnique({ where: { memberId: m.id } });
    expect(row!.expiresAt.getTime() - now.getTime()).toBe(MEMBER_SESSION_MS);
    expect(web).toBeTruthy();
  });

  it("each use renews the 30 days; a token unused for 30 days stops working", async () => {
    const m = await member();
    const t0 = new Date("2026-12-13T10:00:00Z");
    const r = await exchangeHandoff(createHandoffCode(m.id, CHALLENGE, t0), VERIFIER, { now: t0 });
    const t1 = new Date(t0.getTime() + 20 * DAY);
    expect((await resolveMobileSession(r!.token, t1))?.memberId).toBe(m.id);
    const row = await db.memberSession.findUnique({ where: { memberId: m.id } });
    expect(row!.expiresAt.getTime()).toBe(t1.getTime() + MOBILE_SESSION_MS);
    expect(await resolveMobileSession(r!.token, new Date(t1.getTime() + 31 * DAY))).toBeNull();
  });

  it("signing in on the phone ends the other device, and that device is told it was signed out elsewhere (M05)", async () => {
    const m = await member();
    const web = await createMemberSession(m.id, { userAgent: "Mozilla/5.0 Chrome/126" });
    const r = await exchangeHandoff(createHandoffCode(m.id, CHALLENGE), VERIFIER, {});
    expect(await resolveMemberSession(web)).toBeNull();
    expect((await sessionEndReason(web))?.kind).toBe("replaced");
    expect((await resolveMobileSession(r!.token))?.memberId).toBe(m.id);
  });

  it("a deactivated member gets no session, and an active phone session stops working at once", async () => {
    const m = await member();
    const r = await exchangeHandoff(createHandoffCode(m.id, CHALLENGE), VERIFIER, {});
    await db.member.update({ where: { id: m.id }, data: { status: "DEACTIVATED" } });
    expect(await resolveMobileSession(r!.token)).toBeNull();
    expect(await exchangeHandoff(createHandoffCode(m.id, CHALLENGE), VERIFIER, {})).toBeNull();
  });

  it("a bad verifier gives no session", async () => {
    const m = await member();
    expect(await exchangeHandoff(createHandoffCode(m.id, CHALLENGE), "y".repeat(43), {})).toBeNull();
    expect(await db.memberSession.count()).toBe(0);
  });
});

describe("bearerToken", () => {
  it("reads only 'Bearer <token>' of sensible length", () => {
    const h = (v?: string) => new Request("http://x.test/", { headers: v ? { authorization: v } : {} });
    expect(bearerToken(h("Bearer abc123"))).toBe("abc123");
    expect(bearerToken(h("bearer abc123"))).toBe("abc123");
    expect(bearerToken(h("Basic abc123"))).toBeNull();
    expect(bearerToken(h())).toBeNull();
    expect(bearerToken(h("Bearer " + "a".repeat(300)))).toBeNull();
  });
});
