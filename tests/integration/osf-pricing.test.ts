import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { pricingAnswer, quoteAnswer, renewalPayAnswer } from "@/server/osf-pricing";
import { resetData } from "../helpers";

const KEY = "k".repeat(48);
const NOW = new Date("2027-12-01T06:00:00Z"); // 1 Dec 2027 IST
const req = (path: string, key: string | null = KEY, ip = "203.0.113.7") => new Request(`http://localhost${path}`, { headers: { ...(key ? { "x-osf-key": key } : {}), "x-visitor-ip": ip } });

let saved: Awaited<ReturnType<typeof db.billingSettings.findUniqueOrThrow>>;
beforeAll(async () => { saved = await db.billingSettings.findUniqueOrThrow({ where: { id: 1 } }); });
afterAll(async () => { const { id: _id, ...rest } = saved; await db.billingSettings.update({ where: { id: 1 }, data: rest }); }); // leave the shared rate card as found

beforeEach(async () => {
  await resetData();
  vi.stubEnv("OSF_CHECK_KEY", KEY);
  await db.billingSettings.update({ where: { id: 1 }, data: { studyingPrice: 1000, passedUnderOnePrice: 2500, passedOverOnePrice: 5000, corporatePrice: 10000, gatewayPercent: 3, gatewayEnabled: true } });
});
afterEach(() => { vi.unstubAllEnvs(); });

describe("prices for the OSF site (DC-199, OQ-186)", () => {
  it("OSP-01 only the OSF server may ask; the rate card is returned from the billing settings", async () => {
    for (const bad of [null, "x".repeat(48)]) {
      expect((await pricingAnswer(req("/api/pricing", bad), NOW)).status).toBe(401);
      expect((await quoteAnswer(req("/api/pricing/quote?passOutYear=2030", bad), NOW)).status).toBe(401);
      expect((await renewalPayAnswer(req("/api/renewal/pay/x", bad), "x", NOW)).status).toBe(401);
    }
    const ok = await pricingAnswer(req("/api/pricing"), NOW);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("no-store");
    expect(await ok.json()).toEqual({ corporate: 10000, studying: 1000, passedUnderOne: 2500, passedOverOne: 5000, gatewayPercent: 3, gatewayEnabled: true }); // corporate added for the OSF corporate page (DC-231)
    await db.billingSettings.update({ where: { id: 1 }, data: { studyingPrice: 1200, gatewayEnabled: false } });
    expect(await (await pricingAnswer(req("/api/pricing"), NOW)).json()).toMatchObject({ studying: 1200, gatewayEnabled: false });
  });
  it("OSP-02 the quote decides the tier from the India date; a bad or out-of-range year is a 422", async () => {
    const q = async (y: string) => (await quoteAnswer(req(`/api/pricing/quote?passOutYear=${y}`), NOW)).json();
    expect(await q("2030")).toEqual({ tier: "STUDYING", price: 1000, gatewayCharge: 30, total: 1030, gatewayPercent: 3 });
    expect(await q("2027")).toMatchObject({ tier: "UNDER_1Y", price: 2500, gatewayCharge: 75, total: 2575 });
    expect(await q("2026")).toMatchObject({ tier: "UNDER_1Y" });
    expect(await q("2025")).toMatchObject({ tier: "OVER_1Y", price: 5000, total: 5150 });
    const newYearIst = new Date("2027-12-31T20:00:00Z"); // 1 Jan 2028 in India, still 2027 in UTC
    expect(await (await quoteAnswer(req("/api/pricing/quote?passOutYear=2026"), newYearIst)).json()).toMatchObject({ tier: "OVER_1Y" });
    for (const bad of ["", "abc", "20300", "2021", "2033", "2027.5"]) expect((await quoteAnswer(req(`/api/pricing/quote?passOutYear=${bad}`), NOW)).status).toBe(422);
  });
  it("OSP-03 the renewal amount is read by reference with no personal data; unknown or malformed is 404; the caller is rate limited", async () => {
    const m = await db.member.create({ data: { name: "Osp Payer", email: "osp-a@example.test", emailKey: "osp-a@example.test", status: "ACTIVE" } });
    const r = await db.membershipRenewal.create({ data: { memberId: m.id, termStart: new Date("2027-12-15"), termEnd: new Date("2028-12-13"), tier: "STUDYING", price: 1000, gatewayCharge: 30, total: 1030 } });
    const res = await renewalPayAnswer(req(`/api/renewal/pay/${r.id}`), r.id, NOW);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "CONFIRMING", price: 1000, gatewayCharge: 30, total: 1030, gatewayPercent: 3 });
    await db.membershipRenewal.update({ where: { id: r.id }, data: { status: "PAID" } });
    expect(await (await renewalPayAnswer(req("/x"), r.id, NOW)).json()).toMatchObject({ status: "PAID" });
    for (const bad of ["nope", "00000000-0000-4000-8000-000000000000"]) expect((await renewalPayAnswer(req("/x"), bad, NOW)).status).toBe(404);
    let last = 200;
    for (let i = 0; i < 70 && last === 200; i++) last = (await renewalPayAnswer(req("/x", KEY, "198.51.100.9"), r.id, NOW)).status;
    expect(last).toBe(429);
    await db.member.deleteMany({ where: { emailKey: "osp-a@example.test" } });
  });
});

describe("the quote checks the study status against the year (DC-213)", () => {
  const q = (qs: string) => quoteAnswer(req(`/api/pricing/quote?${qs}`), NOW); // 1 Dec 2027: this year is 2027
  it("OSP-06 a status that cannot go with the year is a 422 with a message; a matching one prices as before; no status is checked as before", async () => {
    expect((await q("passOutYear=2024&status=PASSED_OUT")).status).toBe(200);
    expect(await (await q("passOutYear=2024&status=PASSED_OUT")).json()).toMatchObject({ tier: "OVER_1Y", total: 5150 });
    expect((await q("passOutYear=2030&status=YEAR_1")).status).toBe(200);
    expect((await q("passOutYear=2027&status=YEAR_4")).status).toBe(200); // finishing this year is still a study year
    const future = await q("passOutYear=2030&status=PASSED_OUT");
    expect(future.status).toBe(422);
    expect((await future.json() as { error: string }).error).toContain("2027");
    expect((await q("passOutYear=2024&status=YEAR_2")).status).toBe(422);
    expect((await q("passOutYear=2030&status=NOPE")).status).toBe(422);
    expect((await q("passOutYear=2024")).status).toBe(200);
  });

  it("OSP-07 a passed-out visitor has no earliest year (a working person may have finished long ago); a study year and an unspecified status keep the five-year window", async () => {
    const old = await q("passOutYear=2012&status=PASSED_OUT");
    expect(old.status).toBe(200);
    expect(await old.json()).toMatchObject({ tier: "OVER_1Y" });
    expect((await q("passOutYear=2012")).status).toBe(422);
    expect((await q("passOutYear=2012&status=YEAR_2")).status).toBe(422);
    expect((await q("passOutYear=20X2&status=PASSED_OUT")).status).toBe(422);
  });
});
