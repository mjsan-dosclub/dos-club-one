import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import { db } from "@/lib/db";
import { resetData } from "../helpers";
import { handleCorporateHook } from "@/server/corporate";
import { hookSign } from "@/server/signed-hook";
import type { EmailMessage, SendResult } from "@/server/email/send";
import type { RuntimeFlags } from "@/server/runtime-flags";

const KEY = "test-shared-hook-key";
const live: RuntimeFlags = { environment: "production", production: true, zoomTestAllowlist: [] };
const sent: EmailMessage[] = [];
const mail = async (m: EmailMessage): Promise<SendResult> => { sent.push(m); return { ok: true, provider: "ses", id: `ses-corp-${sent.length}` }; };
const report = (over: Record<string, unknown> = {}) => ({ paymentRef: "pay_corp_1", company: "Acme Tech", contact: "Ravi Kumar", email: "hr@acme.example.test", mobile: "9000012345", gstin: "29ABCDE1234F1Z5", price: 10000, gatewayCharge: 300, amountRupees: 10300, paidOn: "2026-12-07", ...over });
const call = (b: object | string, o: { signature?: string | null; secret?: string | undefined; flags?: RuntimeFlags; mailFn?: typeof mail } = {}) => {
  const raw = typeof b === "string" ? b : JSON.stringify(b);
  return handleCorporateHook({ rawBody: raw, signature: o.signature === undefined ? hookSign(KEY, raw) : o.signature, secret: "secret" in o ? o.secret : KEY }, { mail: o.mailFn ?? mail, flags: o.flags ?? live, origin: "https://one.example.test" });
};

let saved: Awaited<ReturnType<typeof db.billingSettings.findUniqueOrThrow>>;
beforeAll(async () => { saved = await db.billingSettings.findUniqueOrThrow({ where: { id: 1 } }); });
afterAll(async () => { const { id: _id, ...rest } = saved; await db.billingSettings.update({ where: { id: 1 }, data: rest }); }); // leave the shared rate card as found

beforeEach(async () => {
  await resetData();
  await db.corporatePayment.deleteMany();
  await db.billingSettings.update({ where: { id: 1 }, data: { corporatePrice: 10000, gatewayPercent: 3, gatewayEnabled: true, contactEmail: "club@example.test" } });
  sent.length = 0;
});

describe("a company's payment from OSF (DC-231, OQ-182)", () => {
  it("COR-01 refuses without the secret (503), with a bad signature (401) and with a bad body (400, including a wrong GSTIN or mobile); nothing is saved or sent", async () => {
    expect((await call(report(), { secret: undefined })).status).toBe(503);
    expect((await call(report(), { signature: "abc" })).status).toBe(401);
    expect((await call("not json")).status).toBe(400);
    for (const bad of [{ paymentRef: "" }, { email: "nope" }, { mobile: "123" }, { gstin: "BAD" }, { price: -1 }, { paidOn: "2026-13-01" }]) expect((await call(report(bad))).status).toBe(400);
    expect(await db.corporatePayment.count()).toBe(0);
    expect(sent).toHaveLength(0);
  });

  it("COR-02 a valid report is saved and the payer gets a confirmation and the club address gets a copy; the same report again changes nothing and sends nothing", async () => {
    expect(await call(report())).toEqual({ status: 200, body: { ok: true } });
    const p = await db.corporatePayment.findUniqueOrThrow({ where: { paymentRef: "pay_corp_1" } });
    expect(p).toMatchObject({ company: "Acme Tech", gstin: "29ABCDE1234F1Z5", paidOn: new Date("2026-12-07") });
    expect(Number(p.amountRupees)).toBe(10300);
    expect(sent.map((m) => m.to.email)).toEqual(["hr@acme.example.test", "club@example.test"]);
    expect(sent[0]!.subject).toBe("Your DOS Club payment is confirmed");
    expect(sent[0]!.text).toContain("29ABCDE1234F1Z5");
    expect(sent[0]!.text).toContain("pay_corp_1");
    expect(sent[1]!.subject).toBe("Corporate payment received: Acme Tech");
    expect(await db.auditLog.count({ where: { action: "corporate.paid" } })).toBe(1);
    expect(await db.auditLog.count({ where: { action: "corporate.amount_flagged" } })).toBe(0);
    expect((await call(report())).status).toBe(200);
    expect(sent).toHaveLength(2);
    expect(await db.corporatePayment.count()).toBe(1);
  });

  it("COR-03 a price or total that differs from One's rate card is saved and flagged, never refused; with no contact email only the payer is emailed; a failed send never undoes the record", async () => {
    expect((await call(report({ paymentRef: "pay_corp_2", price: 9000, gatewayCharge: 270, amountRupees: 9270 }))).status).toBe(200);
    expect(await db.auditLog.count({ where: { action: "corporate.amount_flagged" } })).toBe(1);
    await db.billingSettings.update({ where: { id: 1 }, data: { contactEmail: null } });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      sent.length = 0;
      expect((await call(report({ paymentRef: "pay_corp_3" }))).status).toBe(200);
      expect(sent.map((m) => m.to.email)).toEqual(["hr@acme.example.test"]);
      expect((await call(report({ paymentRef: "pay_corp_4" }), { mailFn: async () => { throw new Error("boom hr@acme.example.test"); } })).status).toBe(200);
      expect(await db.corporatePayment.count({ where: { paymentRef: "pay_corp_4" } })).toBe(1);
      expect(warn.mock.calls.join(" ")).not.toContain("example.test");
    } finally { warn.mockRestore(); }
  });

  it("COR-04 off the live site only an address on the test list is emailed", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect((await call(report({ paymentRef: "pay_corp_5" }), { flags: { environment: "development", production: false, zoomTestAllowlist: ["club@example.test"] } })).status).toBe(200);
      expect(sent.map((m) => m.to.email)).toEqual(["club@example.test"]);
    } finally { warn.mockRestore(); }
  });
});
