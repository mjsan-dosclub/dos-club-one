import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { POST as loginPOST } from "@/app/api/auth/login/route";
import { POST as passwordPOST } from "@/app/api/auth/password/route";
import { POST as totpPOST } from "@/app/api/auth/totp/route";
import { POST as enrolPOST } from "@/app/api/auth/enrol/route";
import { passwordLogin, totpLogin } from "@/server/auth/service";
import { SUPER_ADMIN_ALLOWLIST, homeFor } from "@/lib/super-admin-allowlist";
import { verifyPassword } from "@/server/auth/password";
import { call, cookieFrom, makeAdmin, PASSWORD, resetData, totpNow } from "../helpers";
import { hashPassword } from "@/server/auth/password";
import type { EmailMessage, SendResult } from "@/server/email/send";

const login = (email: string, portal: string | undefined, password = PASSWORD, ip = "10.0.0.1") => call(loginPOST, { body: { email, password, portal }, ip });
const ONE_TIME = `one-time-${"p".repeat(10)}`;

async function collegeAdmin(opts: { mustChange?: boolean; enrolled?: boolean } = {}) {
  const { admin, secret } = await makeAdmin("COLLEGE_ADMIN", { enrolled: opts.enrolled ?? false });
  await db.adminUser.update({ where: { id: admin.id }, data: { passwordHash: await hashPassword(ONE_TIME), mustChangePassword: opts.mustChange ?? true } });
  return { admin, secret };
}

beforeEach(async () => {
  await resetData();
  await db.rateLimit.deleteMany();
});

describe("Super Admin sign-in page (canvas 22): allow-listed accounts only", () => {
  it("SIGN01 an account that is not on the list gets 'Unknown account', the attempt is recorded, and no session starts", async () => {
    const { admin } = await makeAdmin("SUPER_ADMIN", { email: "not-listed@example.test" });
    const r = await login(admin.email, "ops");
    expect(r.res.status).toBe(403);
    expect(r.json.code).toBe("not_allowed");
    expect(r.res.headers.get("set-cookie")).toBeNull();
    const rows = await db.auditLog.findMany({ where: { action: "auth.ops_unknown_account" } });
    expect(rows).toHaveLength(1);
    expect(JSON.stringify([rows[0]!.before, rows[0]!.after])).not.toContain("not-listed"); // the address is not stored, only a short hash
  });

  it("SIGN02 an allow-listed Super Admin with the right password continues to two-step verification", async () => {
    const { admin } = await makeAdmin("SUPER_ADMIN", { email: SUPER_ADMIN_ALLOWLIST[0]! });
    const r = await login(admin.email, "ops");
    expect(r.res.status).toBe(200);
    expect(r.json.next).toBe("/login/totp");
    expect(cookieFrom(r.res)).toContain("dos_session=");
  });

  it("SIGN03 a wrong password on an allow-listed account is the same generic error as anywhere else", async () => {
    const { admin } = await makeAdmin("SUPER_ADMIN", { email: SUPER_ADMIN_ALLOWLIST[0]! });
    const r = await login(admin.email, "ops", "wrong-password-123");
    expect(r.res.status).toBe(401);
    expect(r.json.code).toBeUndefined();
  });

  it("SIGN04 an allow-listed address that is not a Super Admin account cannot use this page", async () => {
    const { admin } = await makeAdmin("ADMIN", { email: SUPER_ADMIN_ALLOWLIST[1]! });
    expect((await login(admin.email, "ops")).res.status).toBe(401);
  });
});

describe("College admin sign-in page (canvas 15) and first-time password change", () => {
  it("SIGN05 a college admin with a one-time password must first choose their own password", async () => {
    const { admin } = await collegeAdmin();
    const r = await login(admin.email, "college", ONE_TIME);
    expect(r.res.status).toBe(200);
    expect(r.json.next).toBe("/college/password");
  });

  it("SIGN06 two-step steps are refused until the password is changed (it cannot be skipped)", async () => {
    const { admin } = await collegeAdmin();
    const cookie = cookieFrom((await login(admin.email, "college", ONE_TIME)).res);
    expect((await call(enrolPOST, { body: { action: "start" }, cookie })).res.status).toBe(401);
    expect((await call(totpPOST, { body: { code: "123456" }, cookie })).res.status).toBe(401);
  });

  it("SIGN07 a weak password and the one-time password itself are refused; a good one is saved once and clears the flag", async () => {
    const { admin } = await collegeAdmin();
    const cookie = cookieFrom((await login(admin.email, "college", ONE_TIME)).res);
    expect((await call(passwordPOST, { body: { newPassword: "short" }, cookie })).res.status).toBe(400);
    expect((await call(passwordPOST, { body: { newPassword: ONE_TIME }, cookie })).res.status).toBe(400);
    const good = `my-own-password-${"q".repeat(6)}`;
    const ok = await call(passwordPOST, { body: { newPassword: good }, cookie });
    expect(ok.res.status).toBe(200);
    expect(ok.json.next).toBe("/enrol-2fa");
    const after = await db.adminUser.findUniqueOrThrow({ where: { id: admin.id } });
    expect(after.mustChangePassword).toBe(false);
    expect(await verifyPassword(after.passwordHash, good)).toBe(true);
    expect(await verifyPassword(after.passwordHash, ONE_TIME)).toBe(false);
    expect(await db.auditLog.count({ where: { action: "auth.password_changed_first_signin", actorId: admin.id } })).toBe(1);
    // the endpoint only works while the flag is set
    expect((await call(passwordPOST, { body: { newPassword: `another-password-${"z".repeat(4)}` }, cookie })).res.status).toBe(401);
  });

  it("SIGN08 after the change, two-step setup works and a college admin lands on Seats; the Super Admin lands on Chapters", async () => {
    const { admin } = await collegeAdmin();
    const good = `my-own-password-${"q".repeat(6)}`;
    const cookie = cookieFrom((await login(admin.email, "college", ONE_TIME)).res);
    await call(passwordPOST, { body: { newPassword: good }, cookie });
    const start = await call(enrolPOST, { body: { action: "start" }, cookie });
    expect(start.res.status).toBe(200);
    expect(homeFor("COLLEGE_ADMIN")).toBe("/college/seats");
    expect(homeFor("SUPER_ADMIN")).toBe("/chapters");
    expect(homeFor("ADMIN")).toBe("/");
  });

  it("SIGN09 a college admin cannot use the Super Admin page or the old shared login; other roles cannot use the college page", async () => {
    const { admin } = await collegeAdmin({ mustChange: false, enrolled: true });
    expect((await login(admin.email, "ops", ONE_TIME)).res.status).toBe(403);
    expect((await login(admin.email, undefined, ONE_TIME)).res.status).toBe(401);
    const { admin: a2 } = await makeAdmin("ADMIN");
    expect((await login(a2.email, "college")).res.status).toBe(401);
  });

  it("SIGN10 a normal college admin sign-in goes to the code page and finishes on Seats", async () => {
    const { admin, secret } = await collegeAdmin({ mustChange: false, enrolled: true });
    const r = await login(admin.email, "college", ONE_TIME);
    expect(r.json.next).toBe("/login/totp");
    const t = await call(totpPOST, { body: { code: await totpNow(secret) }, cookie: cookieFrom(r.res) });
    expect(t.res.status).toBe(200);
    expect(t.json.next).toBe("/college/seats");
  });
});

describe("five wrong codes (canvas 16)", () => {
  const meta = (mail: (m: EmailMessage) => Promise<SendResult>) => ({ ip: "10.9.9.9", userAgent: "vitest", mail });

  async function preMfaToken(email: string) {
    const r = await passwordLogin(email, PASSWORD, { ip: "10.9.9.9", userAgent: "vitest" }, "college");
    if (r.status !== "ok") throw new Error("setup failed");
    return r.token;
  }

  it("LOCK01 each wrong code says how many attempts are left; the fifth locks the account for 15 minutes", async () => {
    const { admin } = await makeAdmin("COLLEGE_ADMIN", { enrolled: true });
    const token = await preMfaToken(admin.email);
    const sent: EmailMessage[] = [];
    const mail = async (m: EmailMessage): Promise<SendResult> => (sent.push(m), { ok: true, provider: "resend", id: "x" });
    const lefts: unknown[] = [];
    for (let i = 0; i < 4; i++) {
      const r = await totpLogin(token, "000000", meta(mail));
      expect(r.status).toBe("invalid");
      lefts.push((r as { attemptsLeft?: number }).attemptsLeft);
    }
    expect(lefts).toEqual([4, 3, 2, 1]);
    expect(sent).toHaveLength(0);
    expect((await totpLogin(token, "000000", meta(mail))).status).toBe("locked");
    expect((await totpLogin(token, "000000", meta(mail))).status).toBe("locked"); // still locked, no second alert
    expect(await db.auditLog.count({ where: { action: "auth.locked", actorId: admin.id } })).toBe(1);
    expect(sent).toHaveLength(SUPER_ADMIN_ALLOWLIST.length);
  });

  it("LOCK02 the alert goes to the Super Admin addresses only, names the locked account and the time, and has no codes or passwords", async () => {
    const { admin } = await makeAdmin("COLLEGE_ADMIN", { enrolled: true });
    const token = await preMfaToken(admin.email);
    const sent: EmailMessage[] = [];
    const mail = async (m: EmailMessage): Promise<SendResult> => (sent.push(m), { ok: true, provider: "resend", id: "x" });
    for (let i = 0; i < 5; i++) await totpLogin(token, "111111", meta(mail));
    expect(sent.map((m) => m.to.email).sort()).toEqual([...SUPER_ADMIN_ALLOWLIST].sort());
    for (const m of sent) {
      expect(m.subject).toMatch(/locked/i);
      expect(m.text).toContain(admin.email);
      expect(m.text).toMatch(/15 minutes/);
      expect(m.text + m.html).not.toContain("111111");
      expect(m.html).not.toMatch(/<script/i);
    }
  });

  it("LOCK03 if the email cannot be sent the account is still locked and the person gets the normal locked answer", async () => {
    const { admin } = await makeAdmin("COLLEGE_ADMIN", { enrolled: true });
    const token = await preMfaToken(admin.email);
    const failing = async (): Promise<SendResult> => ({ ok: false, reason: "unavailable" });
    let last = "";
    for (let i = 0; i < 5; i++) last = (await totpLogin(token, "222222", meta(failing))).status;
    expect(last).toBe("locked");
    expect(await db.auditLog.count({ where: { action: "auth.locked", actorId: admin.id } })).toBe(1);
  });

  it("LOCK04 the API answer for a wrong code carries attemptsLeft so the page can show it", async () => {
    const { admin } = await makeAdmin("COLLEGE_ADMIN", { enrolled: true });
    const cookie = cookieFrom((await login(admin.email, "college")).res);
    const r = await call(totpPOST, { body: { code: "000000" }, cookie });
    expect(r.res.status).toBe(401);
    expect(r.json.attemptsLeft).toBe(4);
  });
});
