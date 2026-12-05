import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { getBillingSettings, paymentHistory, saveBillingSettings } from "@/server/billing-settings";
import { getRateCard } from "@/server/renewal";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
let su: SessionAdmin, admin: SessionAdmin;
const GOOD = { studyingPrice: "1,200", passedUnderOnePrice: "2500", passedOverOnePrice: "5000", corporatePrice: "25,000", gatewayEnabled: true, gatewayPercent: "3", gstEnabled: false, gstin: "", gstRate: "", legalName: "Touchmark Descience Pvt Ltd", address: "Chennai", receiptGstin: "", contactEmail: "pay@example.test" };
let original: Awaited<ReturnType<typeof db.billingSettings.findUniqueOrThrow>>;

beforeEach(async () => {
  await resetData();
  original = await db.billingSettings.findUniqueOrThrow({ where: { id: 1 } });
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  admin = asSession((await makeAdmin("ADMIN")).admin);
});
afterEach(async () => {
  const { updatedAt: _u, id: _i, ...rest } = original;
  await db.billingSettings.update({ where: { id: 1 }, data: rest });
  await db.member.deleteMany({ where: { emailKey: { startsWith: "bil-" } } });
});

describe("billing settings (DC-197, board 101)", () => {
  it("BIL-03 only Super Admin reads, saves or sees payment history", async () => {
    for (const f of [() => getBillingSettings(admin), () => saveBillingSettings(admin, GOOD), () => paymentHistory(admin)]) await expect(f()).rejects.toMatchObject({ status: 403 });
  });
  it("BIL-04 saving applies the prices (commas ignored), logs only what changed, and rejects missing or bad values without changing anything", async () => {
    const saved = await saveBillingSettings(su, GOOD);
    expect(saved).toMatchObject({ studyingPrice: 1200, corporatePrice: 25000, gatewayPercent: 3 });
    expect((await getRateCard()).studying).toBe(1200);
    const log = await db.auditLog.findMany({ where: { entity: "BillingSettings" } });
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ action: "billing.settings.save", actorId: su.id });
    expect(Object.keys(log[0]!.after as object).sort()).toEqual(["address", "contactEmail", "legalName", "studyingPrice"]);
    for (const bad of [{ studyingPrice: "" }, { studyingPrice: "0" }, { studyingPrice: "12.5" }, { gatewayPercent: "101" }, { gatewayPercent: "" }, { legalName: " " }, { contactEmail: "nope" }, { gstin: "123" }, { gstEnabled: true }, { gstEnabled: true, gstin: "22AAAAA0000A1Z5" }]) {
      await expect(saveBillingSettings(su, { ...GOOD, ...bad })).rejects.toMatchObject({ status: 422 });
    }
    expect((await saveBillingSettings(su, { ...GOOD, gstEnabled: true, gstin: "22aaaaa0000a1z5", gstRate: "18" }))).toMatchObject({ gstEnabled: true, gstin: "22AAAAA0000A1Z5", gstRate: 18 });
    expect(await db.auditLog.count({ where: { entity: "BillingSettings" } })).toBe(2);
  });
  it("BIL-05 the gateway switch off removes the charge; past payments keep their own prices; history lists only paid renewals", async () => {
    const m = await db.member.create({ data: { name: "Bil Payer", email: "bil-a@example.test", emailKey: "bil-a@example.test", status: "ACTIVE", passOutYear: 2030 } });
    const mk = (status: "PAID" | "CONFIRMING") => db.membershipRenewal.create({ data: { memberId: m.id, termStart: new Date("2027-12-15"), termEnd: new Date("2028-12-13"), tier: "STUDYING", price: 1000, gatewayCharge: 30, total: 1030, status, paidAt: status === "PAID" ? new Date("2027-12-01T06:00:00Z") : null } });
    await mk("PAID"); await mk("CONFIRMING");
    await saveBillingSettings(su, { ...GOOD, gatewayEnabled: false });
    expect((await getRateCard()).gatewayPercent).toBe(0);
    const h = await paymentHistory(su);
    const mine = h.rows.filter((r) => r.payer === "Bil Payer"); // other files and e2e runs leave their own paid rows
    expect(mine).toHaveLength(1); // the CONFIRMING one is not listed
    expect(mine[0]).toMatchObject({ payer: "Bil Payer", type: "Studying", price: 1000, charge: 30, total: 1030 });
  });
});
