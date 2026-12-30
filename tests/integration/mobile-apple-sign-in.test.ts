import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createHash, createSign, generateKeyPairSync, randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { exchangeHandoff } from "@/server/mobile/token";
import { resetAppleKeys, verifyAppleToken } from "@/server/identity/apple";
import { POST } from "@/app/api/mobile/auth/apple/route";

const VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url");
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const KEYS = { keys: [{ ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" }] };
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");

/** Fresh made-up people on every call, so nothing has to be cleared between tests. */
const person = () => {
  const id = randomUUID();
  return { sub: `apple-${id}`, email: `apl-${id}@college.example.test` };
};

function token(claims: Record<string, unknown> = {}, key = privateKey, header: Record<string, unknown> = { alg: "RS256", kid: "k1" }) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64(header)}.${b64({ iss: "https://appleid.apple.com", aud: "com.descienceosclub.one", sub: "apple-fixed", iat: now, exp: now + 600, nonce: CHALLENGE, email: "apl-fixed@college.example.test", email_verified: "true", ...claims })}`;
  return `${body}.${createSign("RSA-SHA256").update(body).sign(key).toString("base64url")}`;
}
const post = (body: unknown) => POST(new Request("https://one.example.test/api/mobile/auth/apple", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
const member = (email: string) => db.member.create({ data: { name: "Meena Test", email, emailKey: normaliseEmail(email) } });

beforeEach(() => {
  resetAppleKeys();
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(KEYS));
});
afterEach(() => vi.restoreAllMocks());

describe("APL-1 Apple's answer is checked before anything is trusted", () => {
  it("accepts a good token", async () => {
    expect(await verifyAppleToken(token(), CHALLENGE)).toEqual({ sub: "apple-fixed", email: "apl-fixed@college.example.test", emailVerified: true });
  });
  it("refuses a wrong signature, app, issuer, nonce, algorithm, key or an expired token", async () => {
    const other = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
    const bad = [
      token({}, other),
      token({ aud: "com.example.test.other" }),
      token({ iss: "https://evil.example.test" }),
      token({ nonce: "x".repeat(43) }),
      token({ exp: Math.floor(Date.now() / 1000) - 120 }),
      token({}, privateKey, { alg: "none", kid: "k1" }),
      token({}, privateKey, { alg: "RS256", kid: "zz" }),
      "not-a-token",
    ];
    for (const t of bad) expect(await verifyAppleToken(t, CHALLENGE)).toBeNull();
  });
});

describe("APL-2 sign-in from the iPhone", () => {
  it("an enrolled student with the same verified email gets a code that opens a phone session, and the Apple account is linked", async () => {
    const p = person();
    const m = await member(p.email);
    const res = await post({ identityToken: token(p), challenge: CHALLENGE });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(["ok", "first_time"]).toContain(body.status);
    expect(await exchangeHandoff(body.code, VERIFIER, {})).not.toBeNull();
    expect((await db.identityLink.findFirst({ where: { memberId: m.id } }))?.provider).toBe("APPLE");
  });
  it("a hidden (relay) email that matches nobody is not let in", async () => {
    const p = person();
    const body = await (await post({ identityToken: token({ sub: p.sub, email: `${p.sub}@privaterelay.appleid.com`, is_private_email: "true" }), challenge: CHALLENGE })).json();
    expect(body).toEqual({ status: "not_enrolled" });
    expect(await db.identityLink.count({ where: { providerUserId: p.sub } })).toBe(0);
  });
  it("a bad token gets 401 and a bad request 400", async () => {
    expect((await post({ identityToken: token({ aud: "com.example.test.other" }), challenge: CHALLENGE })).status).toBe(401);
    expect((await post({ identityToken: token(), challenge: "short" })).status).toBe(400);
    expect((await post({})).status).toBe(400);
  });
});
