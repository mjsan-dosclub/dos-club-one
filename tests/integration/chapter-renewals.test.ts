import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { allowAccess, extendTerm, listChapterRenewals, recordRenewal, renewalForm, suspendWithReason } from "@/server/chapter-renewals";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
const TODAY = "2027-11-01";
let su: SessionAdmin, admin: SessionAdmin;
const names = ["Cr Active College", "Cr Soon College", "Cr Grace College", "Cr Expired College", "Cr Suspended College", "Cr Exception College"];
const chapter = (name: string, endsOn: string, extra: Record<string, unknown> = {}) => db.chapter.create({ data: { name, seats: 75, startsOn: new Date("2026-01-01"), endsOn: new Date(endsOn), ...extra } });
const member = (tag: string, chapterId: string) => db.member.create({ data: { name: `Cr ${tag}`, email: `cr-${tag}@example.test`, emailKey: `cr-${tag}@example.test`, status: "ACTIVE", chapterId } });
const mine = <T extends { name: string }>(rows: T[]) => rows.filter((r) => names.includes(r.name));

beforeEach(async () => {
  await resetData();
  await db.member.deleteMany({ where: { emailKey: { startsWith: "cr-" } } });
  await db.chapter.deleteMany({ where: { name: { in: names } } });
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  admin = asSession((await makeAdmin("ADMIN")).admin);
});

describe("college chapter renewals (DC-201, boards 97, 98)", () => {
  it("REN-24 the list is Super Admin only, filters by status with counts, shows the reminder ticks and the bounce", async () => {
    await chapter(names[0]!, "2028-06-01");
    const soon = await chapter(names[1]!, "2027-12-20");
    await chapter(names[2]!, "2027-10-28"); // ended 4 days ago: grace
    await chapter(names[3]!, "2027-09-01");
    await chapter(names[4]!, "2028-06-01", { suspendedAt: new Date() });
    await chapter(names[5]!, "2027-09-01", { accessUntil: new Date("2027-12-15") });
    await db.chapterNotice.createMany({ data: [{ chapterId: soon.id, termEnd: new Date("2027-12-20"), daysLeft: 30 }, { chapterId: soon.id, termEnd: new Date("2027-12-20"), daysLeft: 14, bounced: true }, { chapterId: soon.id, termEnd: new Date("2026-12-20"), daysLeft: 7 }] });
    await expect(listChapterRenewals(admin, {}, TODAY)).rejects.toMatchObject({ status: 403 });
    const base = await listChapterRenewals(su, {}, TODAY);
    expect(mine(base.rows).map((r) => r.name)).toEqual([names[1]]); // default: ending in 60 days
    expect(mine(base.rows)[0]).toMatchObject({ sent: { 30: true, 14: true, 7: false, 1: false }, bounced: true, seats: 75 }); // the notice of the older term does not count
    expect(base.bouncedRows.map((r) => r.name)).toContain(names[1]);
    for (const [status, name] of [["grace", names[2]], ["expired", names[3]], ["suspended", names[4]], ["exception", names[5]]] as const) {
      expect(mine((await listChapterRenewals(su, { status }, TODAY)).rows).map((r) => r.name)).toEqual([name]);
    }
    const all = await listChapterRenewals(su, { status: "all", search: "cr " }, TODAY);
    expect(all.total).toBe(6);
    expect(all.counts.exception).toBeGreaterThanOrEqual(1);
    expect(mine((await listChapterRenewals(su, { status: "all", search: "grace" }, TODAY)).rows)).toHaveLength(1);
  });
  it("REN-25 recording a renewal: term from the day after the end (52 weeks), amount due from the rate card, a different amount or a different start needs a note, fewer seats than students is refused; it is logged", async () => {
    const c = await chapter(names[0]!, "2027-11-14", { accessUntil: new Date("2027-12-31") });
    for (let i = 0; i < 3; i++) await member(`s${i}`, c.id);
    const form = await renewalForm(su, c.id, TODAY);
    expect(form).toMatchObject({ defaultStart: "2027-11-15", defaultEnd: "2028-11-13", seatsUsed: 3, studyingPrice: 1000 });
    const good = { termStart: "2027-11-15", seats: "50", amountReceived: "50,000", paidOn: "2027-11-01", reference: "NEFT 123", note: "" };
    await expect(recordRenewal(admin, c.id, good)).rejects.toMatchObject({ status: 403 });
    for (const bad of [{ seats: "2" }, { amountReceived: "49000" }, { termStart: "2027-12-01" }, { reference: " " }, { paidOn: "2027-13-01" }, { seats: "0" }]) {
      await expect(recordRenewal(su, c.id, { ...good, ...bad })).rejects.toMatchObject({ status: expect.any(Number) });
    }
    expect(await db.chapterRenewal.count({ where: { chapterId: c.id } })).toBe(0);
    await recordRenewal(su, c.id, good);
    const after = await db.chapter.findUniqueOrThrow({ where: { id: c.id } });
    expect(after.endsOn.toISOString().slice(0, 10)).toBe("2028-11-13");
    expect(after).toMatchObject({ seats: 50, paymentRef: "NEFT 123", accessUntil: null });
    expect(await db.chapterRenewal.findFirstOrThrow({ where: { chapterId: c.id } })).toMatchObject({ amountDue: 50000, amountReceived: 50000, flagged: false, recordedBy: su.id });
    // a different amount with a note is recorded and flagged
    await recordRenewal(su, c.id, { ...good, termStart: "2028-11-14", amountReceived: "45000", note: "Discount agreed by phone" });
    expect(await db.chapterRenewal.findFirstOrThrow({ where: { chapterId: c.id, flagged: true } })).toMatchObject({ amountDue: 50000, amountReceived: 45000, note: "Discount agreed by phone" });
    const log = await db.auditLog.findMany({ where: { entity: "chapter", entityId: c.id, action: "chapter.renewal.record" }, orderBy: { id: "asc" } });
    expect(log).toHaveLength(2);
    expect(log[1]).toMatchObject({ actorId: su.id, reason: "Discount agreed by phone" });
  });
  it("REN-26 extend, allow access and suspend each need a reason and are logged; access after the grace shows as Exception and stops by itself", async () => {
    const c = await chapter(names[0]!, "2027-10-01");
    await expect(extendTerm(su, c.id, { newEnd: "2027-11-30", reason: " " })).rejects.toMatchObject({ status: 422 });
    await expect(extendTerm(su, c.id, { newEnd: "2027-09-01", reason: "x" })).rejects.toMatchObject({ status: 422 });
    await extendTerm(su, c.id, { newEnd: "2027-10-20", reason: "Sessions cancelled for three weeks" });
    expect((await db.chapter.findUniqueOrThrow({ where: { id: c.id } })).endsOn.toISOString().slice(0, 10)).toBe("2027-10-20");
    await expect(allowAccess(su, c.id, { until: "2027-11-01", reason: "x" }, {}, TODAY)).rejects.toMatchObject({ status: 422 }); // not after today
    await expect(allowAccess(su, c.id, { until: "2027-12-15", reason: "" }, {}, TODAY)).rejects.toMatchObject({ status: 422 });
    await allowAccess(su, c.id, { until: "2027-12-15", reason: "Invoice under discussion" }, {}, TODAY);
    expect((await listChapterRenewals(su, { status: "exception" }, TODAY)).rows.map((r) => r.name)).toContain(names[0]);
    expect((await listChapterRenewals(su, { status: "exception" }, "2027-12-16")).rows.map((r) => r.name)).not.toContain(names[0]); // stops by itself
    await expect(suspendWithReason(su, c.id, { reason: "" })).rejects.toMatchObject({ status: 422 });
    await suspendWithReason(su, c.id, { reason: "Cheque bounced" });
    await expect(suspendWithReason(su, c.id, { reason: "again" })).rejects.toMatchObject({ status: 409 });
    for (const f of [() => extendTerm(admin, c.id, {}), () => allowAccess(admin, c.id, {}), () => suspendWithReason(admin, c.id, {})]) await expect(f()).rejects.toMatchObject({ status: 403 });
    const log = await db.auditLog.findMany({ where: { entity: "chapter", entityId: c.id }, orderBy: { id: "asc" } });
    expect(log.map((l) => [l.action, l.reason])).toEqual([["chapter.term.extend", "Sessions cancelled for three weeks"], ["chapter.access.allow", "Invoice under discussion"], ["chapter.suspend", "Cheque bounced"]]);
  });
});
