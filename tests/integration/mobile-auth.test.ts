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

describe("phone session (DC-265, DC-269: 30 days renewed on use; DC-361: one phone and one browser at a time)", () => {
  it("exchange gives a token that lasts 30 days, while a web session still lasts 8 hours", async () => {
    const m = await member();
    const now = new Date("2026-12-13T10:00:00Z");
    const r = await exchangeHandoff(createHandoffCode(m.id, CHALLENGE, now), VERIFIER, { now, userAgent: "DOSClubOne/1.0 (Android 15)" });
    expect(r).not.toBeNull();
    expect(r!.expiresAt.getTime() - now.getTime()).toBe(MOBILE_SESSION_MS);
    expect(MOBILE_SESSION_MS).toBe(30 * DAY);
    const web = await createMemberSession(m.id, { now });
    const row = await db.memberSession.findUnique({ where: { memberId_kind: { memberId: m.id, kind: "WEB" } } });
    expect(row!.expiresAt.getTime() - now.getTime()).toBe(MEMBER_SESSION_MS);
    expect(web).toBeTruthy();
  });

  it("each use renews the 30 days; a token unused for 30 days stops working", async () => {
    const m = await member();
    const t0 = new Date("2026-12-13T10:00:00Z");
    const r = await exchangeHandoff(createHandoffCode(m.id, CHALLENGE, t0), VERIFIER, { now: t0 });
    const t1 = new Date(t0.getTime() + 20 * DAY);
    expect((await resolveMobileSession(r!.token, t1))?.memberId).toBe(m.id);
    const row = await db.memberSession.findUnique({ where: { memberId_kind: { memberId: m.id, kind: "PHONE" } } });
    expect(row!.expiresAt.getTime()).toBe(t1.getTime() + MOBILE_SESSION_MS);
    expect(await resolveMobileSession(r!.token, new Date(t1.getTime() + 31 * DAY))).toBeNull();
  });

  it("signing in on the phone keeps the browser signed in, and a second phone replaces the first (DC-361, M05 for a phone)", async () => {
    const m = await member();
    const web = await createMemberSession(m.id, { userAgent: "Mozilla/5.0 Chrome/126" });
    const r = await exchangeHandoff(createHandoffCode(m.id, CHALLENGE), VERIFIER, {});
    expect((await resolveMemberSession(web))?.memberId).toBe(m.id);
    expect((await resolveMobileSession(r!.token))?.memberId).toBe(m.id);
    const r2 = await exchangeHandoff(createHandoffCode(m.id, CHALLENGE), VERIFIER, {});
    expect(await resolveMobileSession(r!.token)).toBeNull();
    expect((await sessionEndReason(r!.token))?.kind).toBe("replaced");
    expect((await resolveMobileSession(r2!.token))?.memberId).toBe(m.id);
  });

  it("a deactivated member gets no session, and an active phone session stops working at once", async () => {
    const m = await member();
    const r = await exchangeHandoff(createHandoffCode(m.id, CHALLENGE), VERIFIER, {});
    await db.member.update({ where: { id: m.id }, data: { status: "DEACTIVATED" } });
    expect(await resolveMobileSession(r!.token)).toBeNull();
    expect(await exchangeHandoff(createHandoffCode(m.id, CHALLENGE), VERIFIER, {})).toBeNull();
  });

  it("SEC-HND-1 a handoff code gives a session once; the same code and verifier a second time give nothing", async () => {
    const m = await member();
    const code = createHandoffCode(m.id, CHALLENGE);
    const first = await exchangeHandoff(code, VERIFIER, {});
    expect(first?.token).toBeTruthy();
    expect(await exchangeHandoff(code, VERIFIER, {})).toBeNull();
    expect(await db.memberSession.count()).toBe(1);
  });

  it("SEC-HND-2 a refused try (wrong verifier) does not use the code up, and two quick tries with the right one give one session", async () => {
    const m = await member();
    const code = createHandoffCode(m.id, CHALLENGE);
    expect(await exchangeHandoff(code, "y".repeat(43), {})).toBeNull();
    const [a, b] = await Promise.all([exchangeHandoff(code, VERIFIER, {}), exchangeHandoff(code, VERIFIER, {})]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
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

import { handleProviderCallback } from "@/server/identity/callback";
import { mobileOutcome, outcomeQuery } from "@/server/mobile/outcome";
import { decodeFlow, encodeFlow, validState } from "@/server/mobile/flow";
import { POST as reminderPOST } from "@/app/api/mobile/chapter-reminder/route";
import { GET as inviteGET } from "@/app/api/mobile/invite/route";
import { GET as meGET } from "@/app/api/mobile/me/route";
import { POST as tokenPOST } from "@/app/api/mobile/auth/token/route";
import { POST as logoutPOST } from "@/app/api/mobile/auth/logout/route";

const google = (email: string, sub = "g-1") => ({ provider: "google" as const, raw: { sub, email, email_verified: true } });
const json = (body: unknown) => new Request("http://app.test/api/mobile/auth/token", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const bearer = (t: string) => new Request("http://app.test/api/mobile/me", { headers: { authorization: `Bearer ${t}` } });

describe("what the browser sign-in tells the app (OQ-247, M04 and M05)", () => {
  it("an enrolled student gets a status and a code that the app swaps for a session; the web session made on the way is replaced", async () => {
    const m = await member();
    const r = await handleProviderCallback(google("meena@college.example.test"), undefined, { kind: "PHONE", userAgent: "Chrome" });
    const o = await mobileOutcome(r, CHALLENGE);
    expect(o.status).toBe("first_time"); // registration is not finished yet
    expect(o.code).toBeTruthy();
    const s = await exchangeHandoff(o.code, VERIFIER, {});
    expect((await resolveMobileSession(s!.token))?.memberId).toBe(m.id);
    expect(await db.memberSession.count()).toBe(1);
  });

  it("an address that is not enrolled gets a status only, and no email address appears in what is sent to the app", async () => {
    const r = await handleProviderCallback(google("nobody@college.example.test", "g-9"), undefined, {});
    const o = await mobileOutcome(r, CHALLENGE);
    expect(o).toEqual({ status: "not_enrolled" });
    expect(outcomeQuery(o)).toBe("status=not_enrolled");
  });

  it("a deactivated student is told so", async () => {
    const m = await member();
    await db.member.update({ where: { id: m.id }, data: { status: "DEACTIVATED" } });
    const o = await mobileOutcome(await handleProviderCallback(google("meena@college.example.test"), undefined, {}), CHALLENGE);
    expect(o.status).toBe("deactivated");
    expect(o.code).toBeUndefined();
  });

  it("when another device is signed in the app is asked first (M05); Continue here signs that device out and it is told why", async () => {
    const m = await member();
    const ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
    const first = await createMemberSession(m.id, { kind: "PHONE", userAgent: ua }); // another PHONE: a browser would not be asked (DC-361)
    const o = await mobileOutcome(await handleProviderCallback(google("meena@college.example.test"), undefined, { kind: "PHONE", userAgent: "DOSClubOne" }), CHALLENGE);
    expect(o.status).toBe("other_device");
    expect(o.device).toBe("Chrome on Windows"); // M05 names the other device and when it was last used
    expect(Date.parse(o.lastActive!)).not.toBeNaN();
    expect(outcomeQuery(o)).toContain("device=Chrome+on+Windows");
    expect(await resolveMemberSession(first)).not.toBeNull(); // nothing is ended until the student agrees
    const s = await exchangeHandoff(o.code, VERIFIER, {});
    expect(await resolveMemberSession(first)).toBeNull();
    const res = await meGET(bearer(first));
    expect(res.status).toBe(401);
    expect((await res.json()).reason).toBe("replaced");
    expect((await resolveMobileSession(s!.token))?.memberId).toBe(m.id);
  });

  it("the device that was signed out is still told it was replaced after the browser session is swapped for the phone session", async () => {
    const m = await member();
    const device1 = await createMemberSession(m.id, { kind: "PHONE" });
    const code = createHandoffCode(m.id, CHALLENGE);
    await createMemberSession(m.id, { kind: "PHONE", fromHandoff: false }); // what the sign-in callback did: it replaced device 1
    await exchangeHandoff(code, VERIFIER, {});
    expect((await sessionEndReason(device1))?.kind).toBe("replaced");
  });
});

describe("/api/mobile routes", () => {
  it("token: a good code gives a token; /me answers with it; logout ends it", async () => {
    const m = await member();
    const t = await tokenPOST(json({ code: createHandoffCode(m.id, CHALLENGE), verifier: VERIFIER }));
    expect(t.status).toBe(200);
    const { token } = (await t.json()) as { token: string };
    const me = await meGET(bearer(token));
    expect(me.status).toBe(200);
    expect(await me.json()).toEqual({ id: m.id, name: "Meena Test", email: "meena@college.example.test" });
    expect((await logoutPOST(bearer(token))).status).toBe(204);
    const after = await meGET(bearer(token));
    expect(after.status).toBe(401);
    expect((await after.json()).reason).toBe("invalid");
  });

  it("token: a wrong verifier or a malformed body is refused", async () => {
    const m = await member();
    const code = createHandoffCode(m.id, CHALLENGE);
    expect((await tokenPOST(json({ code, verifier: "z".repeat(43) }))).status).toBe(401);
    expect((await tokenPOST(json({ code }))).status).toBe(400);
    expect((await meGET(new Request("http://app.test/api/mobile/me"))).status).toBe(401);
  });
});

describe("sign-in flow cookie", () => {
  it("round-trips the challenge and state, and refuses malformed or old ones", () => {
    const now = new Date("2026-12-13T10:00:00Z");
    const raw = encodeFlow(CHALLENGE, "state_state_state_1", now);
    expect(decodeFlow(raw, now)).toEqual({ challenge: CHALLENGE, state: "state_state_state_1" });
    expect(decodeFlow(raw, new Date(now.getTime() + 11 * 60 * 1000))).toBeNull();
    expect(decodeFlow("junk", now)).toBeNull();
    expect(validState("short")).toBe(false);
    expect(validState("has space has space!")).toBe(false);
  });
});

describe("Remind me by email on the phone (DC-280)", () => {
  const post = (body: unknown, auth?: string) => new Request("http://app.test/api/mobile/chapter-reminder", { method: "POST", headers: { "content-type": "application/json", ...(auth ? { authorization: `Bearer ${auth}` } : {}) }, body: JSON.stringify(body) });
  async function waiting() {
    await db.chapter.deleteMany({ where: { name: "Future College MOB" } });
    const c = await db.chapter.create({ data: { name: "Future College MOB", seats: 5, startsOn: new Date("2099-01-01"), endsOn: new Date("2099-12-31") } });
    const m = await db.member.create({ data: { name: "Meena Test", email: "meena@college.example.test", emailKey: "meena@college.example.test", status: "ACTIVE", chapterId: c.id } });
    return m;
  }

  it("a chapter that has not started gets a one-purpose code; it saves the reminder once and can never open a session", async () => {
    const m = await waiting();
    const o = await mobileOutcome(await handleProviderCallback(google("meena@college.example.test"), undefined, {}), CHALLENGE);
    expect(o.status).toBe("chapter_not_started");
    expect(o.code).toBeTruthy();
    expect(outcomeQuery(o)).not.toContain("example.test");
    expect(await exchangeHandoff(o.code, VERIFIER, {})).toBeNull(); // not a session code
    expect((await reminderPOST(post({ code: o.code, verifier: VERIFIER }))).status).toBe(200);
    expect((await reminderPOST(post({ code: o.code, verifier: VERIFIER }))).status).toBe(200);
    expect(await db.chapterStartReminder.count({ where: { memberId: m.id } })).toBe(1);
  });

  it("a session code cannot save a reminder, and a wrong verifier or empty body is refused", async () => {
    const m = await waiting();
    expect((await reminderPOST(post({ code: createHandoffCode(m.id, CHALLENGE), verifier: VERIFIER }))).status).toBe(400);
    expect((await reminderPOST(post({ code: createHandoffCode(m.id, CHALLENGE, new Date(), "reminder"), verifier: "z".repeat(43) }))).status).toBe(400);
    expect((await reminderPOST(post({}))).status).toBe(400);
    expect(await db.chapterStartReminder.count()).toBe(0);
  });

  it("the phone's saved session can also ask, even while the chapter is blocked", async () => {
    const m = await waiting();
    const token = await createMemberSession(m.id, { ttlMs: MOBILE_SESSION_MS });
    expect((await meGET(bearer(token))).status).toBe(401);
    expect((await reminderPOST(post({}, token))).status).toBe(200);
    expect(await db.chapterStartReminder.count({ where: { memberId: m.id } })).toBe(1);
  });
});

describe("seat invite preview for the app (M02, DC-283)", () => {
  const get = (t?: string) => new Request(`http://app.test/api/mobile/invite${t === undefined ? "" : `?token=${t}`}`);
  const sha = (v: string) => createHash("sha256").update(v).digest("hex");

  it("a good link gives the college and the masked email, never the full address", async () => {
    const m = await member("meena.r@gmail.com");
    await db.invite.create({ data: { memberId: m.id, tokenHash: sha("tok-m02"), expiresAt: new Date(Date.now() + DAY) } });
    const r = await inviteGET(get("tok-m02"));
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.maskedEmail).toBe("m*****r@gmail.com");
    expect(JSON.stringify(j)).not.toContain("meena.r");
  });

  it("a used, old, unknown or missing link answers 404 with no details", async () => {
    const m = await member("meena.r@gmail.com");
    await db.invite.create({ data: { memberId: m.id, tokenHash: sha("used-m02"), expiresAt: new Date(Date.now() + DAY), usedAt: new Date() } });
    await db.invite.create({ data: { memberId: m.id, tokenHash: sha("old-m02"), expiresAt: new Date(Date.now() - 1000) } });
    for (const t of ["used-m02", "old-m02", "nope", undefined, "x".repeat(300)]) {
      const r = await inviteGET(get(t));
      expect(r.status, String(t)).toBe(404);
      expect(await r.json()).toEqual({ reason: "invalid" });
    }
  });
});
