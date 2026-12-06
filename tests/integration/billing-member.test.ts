import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { resetData } from "../helpers";
import { billingView } from "@/server/billing-view";
import { buildReceiptPdf, receiptNo } from "@/server/receipt-pdf";

let own: string, other: string, college: string;
const mk = (tag: string, chapterId?: string) => db.member.create({ data: { name: `Bill ${tag}`, email: `blm-${tag}@example.test`, emailKey: `blm-${tag}@example.test`, status: "ACTIVE", activatedAt: new Date("2026-12-15T06:00:00Z"), passOutYear: 2030, ...(chapterId ? { chapterId } : {}) } });
const pay = (memberId: string, status: "PAID" | "CONFIRMING" | "NOT_PAID" | "CANCELLED") => db.membershipRenewal.create({ data: { memberId, termStart: new Date("2027-12-15"), termEnd: new Date("2028-12-13"), tier: "STUDYING", price: 1000, gatewayCharge: 30, total: 1030, status, paidAt: status === "PAID" ? new Date("2027-12-01T06:00:00Z") : null } });
const NOW = new Date("2027-12-01T06:00:00Z");

beforeEach(async () => {
  await resetData();
  await db.member.deleteMany({ where: { emailKey: { startsWith: "blm-" } } });
  await db.chapter.deleteMany({ where: { name: "Blm College" } });
  const ch = await db.chapter.create({ data: { kind: "COLLEGE", name: "Blm College", seats: 5, startsOn: new Date("2026-11-01"), endsOn: new Date("2028-10-31") } });
  own = (await mk("own")).id; other = (await mk("other")).id; college = (await mk("college", ch.id)).id;
});

describe("student Billing (DC-198, board 99)", () => {
  it("BIL-06 only a member who joined on their own has Billing; a college-paid member gets nothing", async () => {
    expect(await billingView(college, NOW)).toBeNull();
    const v = await billingView(own, NOW);
    expect(v).toMatchObject({ status: "active", start: "2026-12-15", lastDay: "2027-12-14", due: "2027-12-15", price: 1000, gatewayPercent: 3, open: true });
    expect(v!.idCard).toBeNull();
  });
  it("BIL-07 renewal opens 30 days before the due date; the history shows every payment with its status", async () => {
    const early = await billingView(own, new Date("2027-06-01T06:00:00Z"));
    expect(early).toMatchObject({ open: false, opensOn: "2027-11-15" });
    await pay(own, "PAID"); await pay(own, "NOT_PAID"); await pay(own, "CONFIRMING");
    const v = await billingView(own, NOW);
    expect(v!.history.map((h) => h.status).sort()).toEqual(["CONFIRMING", "NOT_PAID", "PAID"]);
    expect(v!.history.every((h) => h.price === 1000)).toBe(true);
    expect(v!.start).toBe("2027-12-15"); // the paid renewal is the current term once it covers the last day
  });
  it("BIL-08 the receipt is a PDF for a paid renewal of the member's own only", async () => {
    const paid = await pay(own, "PAID"); const unpaid = await pay(own, "NOT_PAID"); const theirs = await pay(other, "PAID");
    const r = await buildReceiptPdf(own, paid.id);
    expect(Buffer.from(r.bytes.subarray(0, 4)).toString()).toBe("%PDF");
    expect(r.fileName).toBe(`dos-club-receipt-${receiptNo(paid.id)}.pdf`);
    await expect(buildReceiptPdf(own, unpaid.id)).rejects.toMatchObject({ status: 404 });
    await expect(buildReceiptPdf(own, theirs.id)).rejects.toMatchObject({ status: 404 });
    await expect(buildReceiptPdf(college, paid.id)).rejects.toMatchObject({ status: 403 });
  });
});

describe("Billing after an OSF joining payment (DC-213)", () => {
  it("BIL-09 the joining payment reads as joining, later ones as renewals; the renewal price is the tier on the due date", async () => {
    await db.member.update({ where: { id: own }, data: { passOutYear: 2026 } }); // 1 Dec 2027: under 1 year today; on the due date 15 Dec 2027 it is the same year
    const first = await db.membershipRenewal.create({ data: { memberId: own, termStart: new Date("2026-12-15"), termEnd: new Date("2027-12-14"), tier: "OVER_1Y", price: 5000, gatewayCharge: 150, total: 5150, status: "PAID", reference: "pay_B1", paidAt: new Date("2026-12-15T06:00:00Z") } });
    await db.auditLog.create({ data: { actorId: null, action: "joining.paid", entity: "member", entityId: own, after: { paymentRef: "pay_B1" } } });
    await pay(own, "NOT_PAID");
    const v = await billingView(own, NOW);
    expect(v!.history.find((h) => h.id === first.id)!.kind).toBe("joining");
    expect(v!.history.filter((h) => h.id !== first.id).every((h) => h.kind === "renewal")).toBe(true);
    await db.member.update({ where: { id: own }, data: { passOutYear: 2025 } }); // under 1 year in 2026; on the due date (2027) it is over 1 year
    const later = await billingView(own, new Date("2026-12-20T06:00:00Z"));
    expect(later).toMatchObject({ price: 5000, priceOn: "2027-12-15" });
  });
});
