import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { resetData } from "../helpers";
import { memberLastDay, renewalStatus, reportRenewal, startRenewal } from "@/server/renewal";

const NOW = new Date("2027-12-01T06:00:00Z"); // 1 Dec 2027 IST
let a: string, b: string;

const mk = (tag: string, passOutYear: number) => db.member.create({ data: { name: `Ren ${tag}`, email: `ren-${tag}@example.test`, emailKey: `ren-${tag}@example.test`, status: "ACTIVE", activatedAt: new Date("2026-12-15T06:00:00Z"), passOutYear } });

beforeEach(async () => {
  await resetData();
  await db.member.deleteMany({ where: { emailKey: { startsWith: "ren-" } } });
  a = (await mk("a", 2030)).id;
  b = (await mk("b", 2025)).id;
});

describe("renewal start, report and status (DC-193)", () => {
  it("REN-11 a renewal is made for the next term at the rate card price; the second click reuses it", async () => {
    expect(await memberLastDay(a)).toBe("2027-12-14");
    const r = await startRenewal(a, NOW);
    expect(r.total).toBe(1030);
    const row = await db.membershipRenewal.findUniqueOrThrow({ where: { id: r.id } });
    expect(row).toMatchObject({ tier: "STUDYING", status: "CONFIRMING" });
    expect(row.termStart.toISOString().slice(0, 10)).toBe("2027-12-15");
    expect(row.termEnd.toISOString().slice(0, 10)).toBe("2028-12-13");
    expect((await startRenewal(a, NOW)).id).toBe(r.id);
    expect(await db.membershipRenewal.count()).toBe(1);
    expect((await startRenewal(b, NOW)).total).toBe(5150); // passed out over 1 year
  });
  it("REN-12 a master's claim has to be approved before a renewal can start; once approved the price is Rs 1000", async () => {
    const claim = await db.mastersClaim.create({ data: { memberId: b, degreeLevel: "Master's", fileName: "id.jpg", mime: "image/jpeg", sizeBytes: 1 } });
    await expect(startRenewal(b, NOW)).rejects.toMatchObject({ status: 409 });
    await db.mastersClaim.update({ where: { id: claim.id }, data: { status: "NOT_APPROVED", reason: "unreadable" } });
    await expect(startRenewal(b, NOW)).rejects.toMatchObject({ status: 409 });
    await db.mastersClaim.update({ where: { id: claim.id }, data: { status: "APPROVED" } });
    expect(await startRenewal(b, NOW)).toMatchObject({ total: 1030 });
    expect(await db.membershipRenewal.count({ where: { tier: "MASTERS" } })).toBe(1);
  });
  it("REN-13 the payment site's report marks it paid once, extends the term, and a later report does not undo it", async () => {
    const { id } = await startRenewal(a, NOW);
    expect(await renewalStatus(a, id)).toEqual({ status: "CONFIRMING", renewedUntil: null });
    await reportRenewal(id, "PAID", "pay_123", NOW);
    expect(await renewalStatus(a, id)).toEqual({ status: "PAID", renewedUntil: "2028-12-13" });
    expect(await memberLastDay(a)).toBe("2028-12-13");
    await reportRenewal(id, "NOT_PAID");
    expect((await db.membershipRenewal.findUniqueOrThrow({ where: { id } })).status).toBe("PAID");
    await expect(reportRenewal("00000000-0000-4000-8000-000000000000", "PAID")).rejects.toMatchObject({ status: 404 });
  });
  it("REN-14 not paid and cancelled are kept; a new click after them makes a fresh renewal; the status page only shows the member's own", async () => {
    const first = (await startRenewal(a, NOW)).id;
    await reportRenewal(first, "CANCELLED");
    expect((await renewalStatus(a, first)).status).toBe("CANCELLED");
    const second = (await startRenewal(a, NOW)).id;
    expect(second).not.toBe(first);
    await expect(renewalStatus(b, second)).rejects.toMatchObject({ status: 404 });
  });
});
