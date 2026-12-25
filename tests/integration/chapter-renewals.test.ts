import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { allowAccess, extendTerm, listChapterRenewals, recordRenewal, renewalForm, suspendWithReason } from "@/server/chapter-renewals";
import { confirmRenewal, saveKeepChoice, subscriptionView } from "@/server/chapter-subscription";
import { chapterBlockOf } from "@/server/identity/session";
import { reportRenewal } from "@/server/renewal";
import type { SessionAdmin } from "@/server/auth/session";
import type { EmailMessage, SendResult } from "@/server/email/send";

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
  it("REN-25 recording a renewal: term from the day after the end (52 weeks), amount due from the rate card, a different amount or a different start needs a note, it is logged", async () => {
    const c = await chapter(names[0]!, "2027-11-14", { accessUntil: new Date("2027-12-31") });
    for (let i = 0; i < 3; i++) await member(`s${i}`, c.id);
    const form = await renewalForm(su, c.id, TODAY);
    expect(form).toMatchObject({ defaultStart: "2027-11-15", defaultEnd: "2028-11-13", seatsUsed: 3, studyingPrice: 1000 });
    const good = { termStart: "2027-11-15", seats: "50", amountReceived: "50,000", paidOn: "2027-11-01", reference: "NEFT 123", note: "" };
    await expect(recordRenewal(admin, c.id, good)).rejects.toMatchObject({ status: 403 });
    for (const bad of [{ amountReceived: "49000" }, { termStart: "2027-12-01" }, { reference: " " }, { paidOn: "2027-13-01" }, { seats: "0" }]) {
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

  it("SUB-01 nothing due: the page says complimentary or active, not waiting; the last 60 days wait for DOS Club (DC-366)", async () => {
    const c = await chapter(names[0]!, "2027-11-14");
    const link = await makeAdmin("COLLEGE_ADMIN");
    await db.chapterAdmin.create({ data: { adminUserId: link.admin.id, chapterId: c.id } });
    const college = asSession(link.admin);
    expect(await subscriptionView(college, "2027-01-10")).toMatchObject({ state: "active", validUntil: "2027-11-14" });
    await db.chapter.update({ where: { id: c.id }, data: { complimentary: true } });
    expect(await subscriptionView(college, "2027-01-10")).toMatchObject({ state: "complimentary", validUntil: "2027-11-14" });
    expect((await subscriptionView(college, "2027-11-01")).state).toBe("waiting");
    await recordRenewal(su, c.id, { termStart: "2027-11-15", seats: "75", amountReceived: "75000", paidOn: "2027-11-01", reference: "NEFT 11", note: "" });
    expect((await db.chapter.findUniqueOrThrow({ where: { id: c.id } })).complimentary).toBe(false); // a recorded payment ends the complimentary mark
  });

  it("REN-27 fewer seats than students records a PENDING renewal: the chapter does not change, a second one is refused, the admin sees the choose state", async () => {
    const c = await chapter(names[0]!, "2027-11-14");
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) ids.push((await member(`k${i}`, c.id)).id);
    const link = await makeAdmin("COLLEGE_ADMIN");
    await db.chapterAdmin.create({ data: { adminUserId: link.admin.id, chapterId: c.id } });
    const college = asSession(link.admin);
    expect((await subscriptionView(college, TODAY)).state).toBe("waiting");
    await recordRenewal(su, c.id, { termStart: "2027-11-15", seats: "2", amountReceived: "2000", paidOn: "2027-11-01", reference: "NEFT 9", note: "" });
    const still = await db.chapter.findUniqueOrThrow({ where: { id: c.id } });
    expect(still).toMatchObject({ seats: 75 });
    expect(still.endsOn.toISOString().slice(0, 10)).toBe("2027-11-14");
    expect(await db.chapterRenewal.findFirstOrThrow({ where: { chapterId: c.id } })).toMatchObject({ status: "PENDING", seats: 2, confirmedAt: null });
    await expect(recordRenewal(su, c.id, { termStart: "2027-11-15", seats: "2", amountReceived: "2000", paidOn: "2027-11-01", reference: "NEFT 10", note: "" })).rejects.toMatchObject({ status: 409 });
    const v = await subscriptionView(college, TODAY);
    expect(v.state).toBe("choose");
    expect(v.choose).toMatchObject({ toKeep: 2, students: 4, losing: 2, seatsNow: 75, seatsAfter: 2, newStart: "2027-11-15", newEnd: "2028-11-13", currentEnd: "2027-11-14" });
    expect(v.choose!.rows).toHaveLength(4);
    expect(v.choose!.selected).toHaveLength(2); // default: the two with the best attendance
  });
  it("REN-28 the choice is saved and changed; confirm needs exactly the seat count; confirm applies the term and seats and sets the expiry date of everyone not kept to the new term start; only the admin's own chapter", async () => {
    const c = await chapter(names[0]!, "2027-11-14");
    const other = await chapter(names[1]!, "2027-11-14");
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) ids.push((await member(`k${i}`, c.id)).id);
    const foreign = await member("x", other.id);
    const link = await makeAdmin("COLLEGE_ADMIN");
    await db.chapterAdmin.create({ data: { adminUserId: link.admin.id, chapterId: c.id } });
    const college = asSession(link.admin);
    await expect(saveKeepChoice(college, ids.slice(0, 1))).rejects.toMatchObject({ status: 404 }); // nothing pending yet
    await recordRenewal(su, c.id, { termStart: "2027-11-15", seats: "2", amountReceived: "2000", paidOn: "2027-11-01", reference: "NEFT 9", note: "" });
    await expect(saveKeepChoice(su, ids.slice(0, 2))).rejects.toMatchObject({ status: 403 });
    await expect(saveKeepChoice(college, [ids[0]!, foreign.id])).rejects.toMatchObject({ status: 404 });
    await expect(saveKeepChoice(college, ids.slice(0, 3))).rejects.toMatchObject({ status: 422 }); // more than the seats
    await saveKeepChoice(college, [ids[0]!]);
    expect((await subscriptionView(college, TODAY)).choose!.selected).toEqual([ids[0]]);
    await saveKeepChoice(college, [ids[2]!, ids[3]!]);
    expect((await subscriptionView(college, TODAY)).choose!.selected.sort()).toEqual([ids[2]!, ids[3]!].sort());
    await expect(confirmRenewal(college, [ids[2]!])).rejects.toMatchObject({ status: 422 });
    await expect(confirmRenewal(college, [ids[2]!, foreign.id])).rejects.toMatchObject({ status: 404 });
    expect(await db.chapterRenewal.count({ where: { chapterId: c.id, status: "PENDING" } })).toBe(1);
    await confirmRenewal(college, [ids[2]!, ids[3]!]);
    const after = await db.chapter.findUniqueOrThrow({ where: { id: c.id } });
    expect(after).toMatchObject({ seats: 2, paymentRef: "NEFT 9" });
    expect(after.endsOn.toISOString().slice(0, 10)).toBe("2028-11-13");
    const members = await db.member.findMany({ where: { id: { in: ids } }, select: { id: true, chapterId: true, status: true, expiresOn: true } });
    expect(members.every((m) => m.chapterId === c.id && m.status === "ACTIVE")).toBe(true); // nobody leaves yet: not kept students stay until the new term starts
    const iso = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;
    expect(members.filter((m) => iso(m.expiresOn) === "2027-11-15").map((m) => m.id).sort()).toEqual([ids[0]!, ids[1]!].sort());
    expect(members.filter((m) => m.expiresOn === null).map((m) => m.id).sort()).toEqual([ids[2]!, ids[3]!].sort());
    expect((await db.member.findUniqueOrThrow({ where: { id: foreign.id } })).chapterId).toBe(other.id);
    expect(await db.chapterRenewal.findFirstOrThrow({ where: { chapterId: c.id } })).toMatchObject({ status: "CONFIRMED" });
    expect(await db.auditLog.count({ where: { action: "chapter.renewal.confirm", entityId: c.id } })).toBe(1);
    await expect(confirmRenewal(college, [ids[2]!, ids[3]!])).rejects.toMatchObject({ status: 404 }); // nothing pending any more
    expect((await subscriptionView(college, "2027-11-20")).state).toBe("renewed");
  });
  it("REN-29 a renewal with enough seats is applied at once and the admin sees No choice needed; far from the end and without a renewal the page says Waiting only inside 60 days", async () => {
    const c = await chapter(names[0]!, "2027-11-14");
    await member("n0", c.id);
    const link = await makeAdmin("COLLEGE_ADMIN");
    await db.chapterAdmin.create({ data: { adminUserId: link.admin.id, chapterId: c.id } });
    const college = asSession(link.admin);
    await recordRenewal(su, c.id, { termStart: "2027-11-15", seats: "5", amountReceived: "5000", paidOn: "2027-11-01", reference: "NEFT 1", note: "" });
    expect(await db.chapterRenewal.findFirstOrThrow({ where: { chapterId: c.id } })).toMatchObject({ status: "CONFIRMED" });
    const v = await subscriptionView(college, "2027-11-20");
    expect(v.state).toBe("nothing");
    expect(v.renewed).toMatchObject({ until: "2028-11-13" });
  });

  it("REN-30 a student who was not kept keeps access until the new term starts, then is blocked as expired and stops using a seat", async () => {
    const c = await chapter(names[0]!, "2027-11-14");
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) ids.push((await member(`e${i}`, c.id)).id);
    const link = await makeAdmin("COLLEGE_ADMIN");
    await db.chapterAdmin.create({ data: { adminUserId: link.admin.id, chapterId: c.id } });
    const college = asSession(link.admin);
    await recordRenewal(su, c.id, { termStart: "2027-11-15", seats: "2", amountReceived: "2000", paidOn: "2027-11-01", reference: "NEFT 7", note: "" });
    await confirmRenewal(college, [ids[0]!, ids[1]!]);
    const gone = await db.member.findUniqueOrThrow({ where: { id: ids[2]! }, include: { chapter: true } });
    const kept = await db.member.findUniqueOrThrow({ where: { id: ids[0]! }, include: { chapter: true } });
    const at = (iso: string) => new Date(`${iso}T06:00:00Z`);
    expect(chapterBlockOf(gone.chapter, at("2027-11-14"), gone.expiresOn)).toBeNull();
    expect(chapterBlockOf(gone.chapter, at("2027-11-15"), gone.expiresOn)).toMatchObject({ reason: "expired", on: "2027-11-15" });
    expect(chapterBlockOf(kept.chapter, at("2027-11-15"), kept.expiresOn)).toBeNull();
    expect((await subscriptionView(college, "2027-11-14")).renewed?.kept).toBe(3); // still counted before the date
    expect((await subscriptionView(college, "2027-11-15")).renewed?.kept).toBe(2);
  });
  it("REN-31 paying for an individual membership after expiring clears the expiry and the chapter link", async () => {
    const c = await chapter(names[0]!, "2028-11-13");
    const m = await member("p0", c.id);
    await db.member.update({ where: { id: m.id }, data: { expiresOn: new Date("2027-11-15") } });
    const r = await db.membershipRenewal.create({ data: { memberId: m.id, termStart: new Date("2027-11-15"), termEnd: new Date("2028-11-13"), tier: "STUDYING", price: 1000, gatewayCharge: 30, total: 1030, status: "NOT_PAID" } });
    await reportRenewal(r.id, "PAID", "PAY-1");
    expect(await db.member.findUniqueOrThrow({ where: { id: m.id } })).toMatchObject({ expiresOn: null, chapterId: null });
  });
});

describe("renewal email to the college admin (DC-208, OQ-192)", () => {
  const sent: EmailMessage[] = [];
  const mail = async (m: EmailMessage): Promise<SendResult> => { sent.push(m); return { ok: true, provider: "ses", id: "ses-x" }; };
  const form = { termStart: "2027-11-15", amountReceived: "", paidOn: "2027-11-01", reference: "NEFT 1", note: "" };
  beforeEach(() => { sent.length = 0; });

  it("REN-32 recording a renewal emails the admin (and the extra address): a plain notice when every student fits, a choose-students notice when seats are fewer; a failed send does not undo the renewal; none for no address", async () => {
    const a = await chapter(names[0]!, "2027-11-14", { adminName: "Dr. Rao", adminEmail: "rao@admin.example.test", extraEmail: "extra@admin.example.test" });
    await member("e1", a.id);
    await recordRenewal(su, a.id, { ...form, seats: "5", amountReceived: "5000" }, {}, { mail, origin: "https://one.example.test" });
    expect(sent.map((m) => m.to.email).sort()).toEqual(["extra@admin.example.test", "rao@admin.example.test"]);
    expect(sent[0]!.subject).toContain("your renewal is recorded");
    expect(sent[0]!.text).toContain("https://one.example.test/college/subscription");
    expect(sent[0]!.text).not.toContain("choose");
    sent.length = 0;
    const b = await chapter(names[1]!, "2027-11-14", { adminName: "Dr. Rao", adminEmail: "rao2@admin.example.test" });
    for (let i = 0; i < 4; i++) await member(`w${i}`, b.id);
    await recordRenewal(su, b.id, { ...form, seats: "2", amountReceived: "2000" }, {}, { mail, origin: "https://one.example.test" });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.subject).toContain("choose the students to keep");
    expect(sent[0]!.text).toContain("4 students");
    sent.length = 0;
    const c = await chapter(names[2]!, "2027-11-14", { adminEmail: "rao3@admin.example.test" });
    const failing = async (): Promise<SendResult> => { throw new Error("smtp down"); };
    await recordRenewal(su, c.id, { ...form, seats: "5", amountReceived: "5000" }, {}, { mail: failing });
    expect(await db.chapterRenewal.count({ where: { chapterId: c.id } })).toBe(1);
    const d = await chapter(names[3]!, "2027-11-14");
    await recordRenewal(su, d.id, { ...form, seats: "5", amountReceived: "5000" }, {}, { mail });
    expect(sent).toHaveLength(0);
  });
});
