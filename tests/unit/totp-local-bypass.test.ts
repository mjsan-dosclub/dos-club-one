import { afterEach, describe, expect, it } from "vitest";
import { checkTotp } from "@/server/auth/totp";

// LTB-01..04 (DC-354): a fixed two-step code works only on a local test machine; the live site and any real database never accept it.
const KEY = "JBSWY3DPEHPK3PXP";
const ENV_KEYS = ["ONE_LOCAL_2FA_CODE", "ONE_ENV", "VERCEL_ENV", "DATABASE_URL"] as const;
const saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
afterEach(() => { for (const k of ENV_KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } });
const local = () => { delete process.env.ONE_ENV; delete process.env.VERCEL_ENV; process.env.DATABASE_URL = "postgresql://u:p@127.0.0.1:54329/dos_test"; };

describe("local two-step bypass", () => {
  it("LTB-01 the fixed code is accepted on a local machine with a local database", async () => {
    local(); process.env.ONE_LOCAL_2FA_CODE = "123456";
    expect((await checkTotp(KEY, "123456", null)).ok).toBe(true);
  });
  it("LTB-02 without the variable a wrong code is refused", async () => {
    local(); delete process.env.ONE_LOCAL_2FA_CODE;
    expect((await checkTotp(KEY, "123456", null)).ok).toBe(false);
  });
  it("LTB-03 never on the live site or a preview, even with the variable set", async () => {
    local(); process.env.ONE_LOCAL_2FA_CODE = "123456";
    for (const env of ["production", "preview"]) {
      process.env.ONE_ENV = env;
      expect((await checkTotp(KEY, "123456", null)).ok).toBe(false);
    }
    delete process.env.ONE_ENV; process.env.VERCEL_ENV = "production";
    expect((await checkTotp(KEY, "123456", null)).ok).toBe(false);
  });
  it("LTB-04 never against a database that is not on this machine", async () => {
    local(); process.env.ONE_LOCAL_2FA_CODE = "123456";
    process.env.DATABASE_URL = ["postgresql:/", "db.example.com:5432/live"].join("/");
    expect((await checkTotp(KEY, "123456", null)).ok).toBe(false);
  });
});
