import { afterAll, afterEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET } from "@/app/api/dev-login/route";
import { onLocalTestMachine } from "@/server/local-test";

// LTB-05..07 (DC-356): the local sign-in link works only on a local test machine.
const ENV = ["ONE_LOCAL_TEST", "ONE_ENV", "VERCEL_ENV"] as const;
const saved = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));
const EMAIL = "ltb-dev-login@example.test";
afterEach(() => { for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } });
afterAll(async () => { await db.memberSession.deleteMany({ where: { member: { emailKey: EMAIL } } }); await db.member.deleteMany({ where: { emailKey: EMAIL } }); });
const call = (email: string) => GET(new Request(`http://localhost:3100/api/dev-login?email=${encodeURIComponent(email)}`));

describe("local sign-in link", () => {
  it("LTB-05 the guard needs ONE_LOCAL_TEST=1, a local database and a non-live environment", () => {
    const base = { ONE_LOCAL_TEST: "1", DATABASE_URL: "postgresql://127.0.0.1:54329/dos_test" };
    expect(onLocalTestMachine(base)).toBe(true);
    expect(onLocalTestMachine({ ...base, ONE_LOCAL_TEST: undefined })).toBe(false);
    expect(onLocalTestMachine({ ...base, ONE_ENV: "production" })).toBe(false);
    expect(onLocalTestMachine({ ...base, VERCEL_ENV: "preview" })).toBe(false);
    expect(onLocalTestMachine({ ...base, DATABASE_URL: ["postgresql:/", "db.example.com/live"].join("/") })).toBe(false);
  });
  it("LTB-06 the route is not found when the machine is not a local test machine", async () => {
    delete process.env.ONE_LOCAL_TEST;
    expect((await call(EMAIL)).status).toBe(404);
  });
  it("LTB-07 on a local test machine it signs the member in and opens Home; unknown or deactivated members get 404", async () => {
    process.env.ONE_LOCAL_TEST = "1"; delete process.env.ONE_ENV; delete process.env.VERCEL_ENV;
    await db.member.create({ data: { name: "Ltb Person", email: EMAIL, emailKey: EMAIL, status: "ACTIVE" } });
    const ok = await call(EMAIL);
    expect(ok.status).toBe(307);
    expect(new URL(ok.headers.get("location")!).pathname).toBe("/home");
    expect(ok.headers.get("set-cookie")).toContain("dos_member_session=");
    expect(ok.headers.get("set-cookie")).not.toMatch(/;\s*secure/i); // plain http on localhost: Safari and others drop a Secure cookie there
    expect((await call("nobody@example.test")).status).toBe(404);
    await db.member.update({ where: { emailKey: EMAIL }, data: { status: "DEACTIVATED" } });
    expect((await call(EMAIL)).status).toBe(404);
  });
});
