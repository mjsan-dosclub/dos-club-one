import { describe, it, expect, beforeEach } from "vitest";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { devSignInEmail, devSignInOutcome } from "@/server/mobile/dev-signin";
import { redeemHandoffCode } from "@/server/mobile/handoff";

const VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url");
const ENV = { NODE_ENV: "development", DEV_SIGN_IN_EMAIL: "emulator@example.test" } as unknown as NodeJS.ProcessEnv;
const EMAIL = "emulator@example.test";

beforeEach(async () => {
  await db.memberSession.deleteMany();
  await db.member.deleteMany();
});

describe("Dev-only emulator sign-in (DC-286)", () => {
  it("is on only for localhost, outside production, with a fake @example.test address", () => {
    expect(devSignInEmail("http://localhost:3001/x", ENV)).toBe(EMAIL);
    expect(devSignInEmail("http://127.0.0.1:3001/x", ENV)).toBe(EMAIL);
    expect(devSignInEmail("https://one.example.org/x", ENV)).toBeNull();
    expect(devSignInEmail("http://localhost:3001/x", { ...ENV, NODE_ENV: "production" })).toBeNull();
    expect(devSignInEmail("http://localhost:3001/x", { ...ENV, DEV_SIGN_IN_EMAIL: "real@college.edu" })).toBeNull();
    expect(devSignInEmail("http://localhost:3001/x", { NODE_ENV: "development" } as unknown as NodeJS.ProcessEnv)).toBeNull();
  });

  it("gives a handoff code for an active member, tied to the app's challenge", async () => {
    const m = await db.member.create({ data: { name: "Emu", email: EMAIL, emailKey: normaliseEmail(EMAIL), status: "ACTIVE", registeredAt: new Date() } });
    const o = await devSignInOutcome(EMAIL, CHALLENGE);
    expect(o.status).toBe("ok");
    expect(redeemHandoffCode(o.code, VERIFIER)).toBe(m.id);
  });

  it("an unregistered member goes to first_time; unknown or deactivated members get no code", async () => {
    await db.member.create({ data: { name: "New", email: EMAIL, emailKey: normaliseEmail(EMAIL), status: "ACTIVE" } });
    expect((await devSignInOutcome(EMAIL, CHALLENGE)).status).toBe("first_time");
    await db.member.update({ where: { emailKey: normaliseEmail(EMAIL) }, data: { status: "DEACTIVATED" } });
    expect(await devSignInOutcome(EMAIL, CHALLENGE)).toEqual({ status: "deactivated" });
    expect(await devSignInOutcome("nobody@example.test", CHALLENGE)).toEqual({ status: "not_enrolled" });
  });
});
