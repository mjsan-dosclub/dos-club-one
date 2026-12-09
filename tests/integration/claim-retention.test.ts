import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { resetData } from "../helpers";
import { purgeExpiredIdCards } from "@/server/claim-retention";

const mk = async (tag: string, activatedAt: Date | null) => {
  const m = await db.member.create({ data: { name: `Ret ${tag}`, email: `ret-${tag}@example.test`, emailKey: `ret-${tag}@example.test`, status: "ACTIVE", activatedAt, passOutYear: 2030 } });
  const c = await db.mastersClaim.create({ data: { memberId: m.id, degreeLevel: "Master's", status: "APPROVED", fileName: "id.jpg", mime: "image/jpeg", sizeBytes: 3, data: { create: { bytes: Buffer.from([0xff, 0xd8, 0xff]) } } } });
  return { m, c };
};

beforeEach(async () => {
  await resetData();
  await db.member.deleteMany({ where: { emailKey: { startsWith: "ret-" } } });
});

describe("ID card retention (DC-162)", () => {
  it("REN-34 the card is deleted once the membership and its grace are over; the claim row stays; inside the term, in grace, or not started it is kept", async () => {
    const ended = await mk("ended", new Date("2026-12-15T06:00:00Z"));
    const grace = await mk("grace", new Date("2026-12-20T06:00:00Z")); // last day 19 Dec 2027, grace to 26 Dec
    const early = await mk("early", null);
    const now = new Date("2027-12-23T06:00:00Z"); // ended: last day 14 Dec + 7 days grace = 21 Dec
    expect(await purgeExpiredIdCards(now)).toEqual({ deleted: 1 });
    expect(await db.mastersClaimData.findUnique({ where: { claimId: ended.c.id } })).toBeNull();
    expect(await db.mastersClaim.findUnique({ where: { id: ended.c.id } })).toMatchObject({ status: "APPROVED" });
    expect(await db.mastersClaimData.findUnique({ where: { claimId: grace.c.id } })).not.toBeNull();
    expect(await db.mastersClaimData.findUnique({ where: { claimId: early.c.id } })).not.toBeNull();
    expect(await db.auditLog.count({ where: { action: "claim.card_deleted" } })).toBe(1);
    expect(await purgeExpiredIdCards(now)).toEqual({ deleted: 0 }); // safe to run again
  });
  it("REN-35 a renewal moves the last day on, so the card stays until the new term ends", async () => {
    const m = await mk("renewed", new Date("2026-12-15T06:00:00Z"));
    await db.membershipRenewal.create({ data: { memberId: m.m.id, termStart: new Date("2027-12-15"), termEnd: new Date("2028-12-13"), tier: "MASTERS", price: 1000, gatewayCharge: 30, total: 1030, status: "PAID", paidAt: new Date("2027-12-01T06:00:00Z") } });
    expect(await purgeExpiredIdCards(new Date("2028-03-01T06:00:00Z"))).toEqual({ deleted: 0 });
    expect(await purgeExpiredIdCards(new Date("2028-12-25T06:00:00Z"))).toEqual({ deleted: 1 });
  });
});
