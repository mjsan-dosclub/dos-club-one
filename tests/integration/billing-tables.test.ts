import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { resetData } from "../helpers";

beforeEach(async () => {
  await resetData();
  await db.member.deleteMany({ where: { emailKey: { startsWith: "bill-" } } });
});

describe("renewal and billing tables (schema one, DC-191)", () => {
  it("BIL-01 the migration seeds the one rate card row with the owner's prices and 3% gateway charge; a second row is refused", async () => {
    const rows = await db.billingSettings.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: 1, studyingPrice: 1000, passedUnderOnePrice: 2500, passedOverOnePrice: 5000, corporatePrice: 25000, gstEnabled: false, gstin: null });
    expect(Number(rows[0]!.gatewayPercent)).toBe(3);
    await expect(db.billingSettings.create({ data: { id: 2, studyingPrice: 1, passedUnderOnePrice: 1, passedOverOnePrice: 1, corporatePrice: 1, gatewayPercent: 1 } })).rejects.toThrow();
  });
  it("BIL-02 a master's claim starts under review with its card kept apart; deleting the member removes claim, card and renewals", async () => {
    const m = await db.member.create({ data: { name: "Bill A", email: "bill-a@example.test", emailKey: "bill-a@example.test" } });
    const claim = await db.mastersClaim.create({ data: { memberId: m.id, degreeLevel: "Master's", fileName: "id.jpg", mime: "image/jpeg", sizeBytes: 3, data: { create: { bytes: Buffer.from([1, 2, 3]) } } } });
    expect(claim.status).toBe("UNDER_REVIEW");
    await db.membershipRenewal.create({ data: { memberId: m.id, termStart: new Date("2027-12-15"), termEnd: new Date("2028-12-13"), tier: "MASTERS", price: 1000, gatewayCharge: 30, total: 1030 } });
    expect((await db.membershipRenewal.findFirstOrThrow({ where: { memberId: m.id } })).status).toBe("CONFIRMING");
    await db.member.delete({ where: { id: m.id } });
    expect(await db.mastersClaim.count({ where: { memberId: m.id } })).toBe(0); // scoped: other test files and e2e runs leave their own rows
    expect(await db.mastersClaimData.count({ where: { claimId: claim.id } })).toBe(0);
    expect(await db.membershipRenewal.count({ where: { memberId: m.id } })).toBe(0);
  });
});
