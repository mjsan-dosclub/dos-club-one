import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { chaptersCsv } from "@/server/chapters";
import { chapterStudentsCsv, getMemberProfile, listChapterStudents } from "@/server/chapter-students";
import { normaliseEmail } from "@/server/identity/resolve";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
let su: SessionAdmin, college: string, other: string;

const member = (n: string, over: Record<string, unknown> = {}) =>
  db.member.create({ data: { name: `Student ${n}`, email: `s${n}@example.test`, emailKey: normaliseEmail(`s${n}@example.test`), chapterId: college, ...over } });

beforeEach(async () => {
  await resetData();
  await db.memberSession.deleteMany(); await db.invite.deleteMany(); await db.identityLink.deleteMany(); await db.emailMessage.deleteMany(); await db.member.deleteMany();
  await db.chapter.deleteMany({ where: { kind: "COLLEGE" } });
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  college = (await db.chapter.create({ data: { name: "Sample College", seats: 75, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31"), paymentRef: "P1" } })).id;
  other = (await db.chapter.create({ data: { name: "Other College", seats: 10, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } })).id;
});

describe("students of a chapter for the Super Admin (DC-047)", () => {
  it("CHS01 lists only that chapter's students with their status; the common chapter holds members with no college chapter", async () => {
    await member("1", { status: "ACTIVE", registeredAt: new Date("2027-01-05T10:00:00Z"), mobile: "9000011111", yearOfStudy: "3rd year", college: "Sample College" });
    await member("2"); // invited
    await member("3", { status: "DEACTIVATED" });
    await member("4", { chapterId: other });
    await member("5", { chapterId: null, status: "ACTIVE" });
    const r = await listChapterStudents(college, {}, su);
    expect(r.chapter).toMatchObject({ id: college, name: "Sample College", kind: "COLLEGE" });
    expect(r.data.map((x) => [x.name, x.status])).toEqual([["Student 1", "active"], ["Student 2", "invited"], ["Student 3", "removed"]]);
    expect(r.counts).toMatchObject({ active: 1, invited: 1, removed: 1 });
    const common = await listChapterStudents("common", {}, su);
    expect(common.data.map((x) => x.name)).toEqual(["Student 5"]);
  });
  it("CHS07 each row says which Skills student record it links to (null until the student registers), so the list can open the main student page (DC-217)", async () => {
    const sid = "7d1c0f6e-3a55-4a49-9d0a-0d9b1d9a7e11";
    await member("1", { status: "ACTIVE", studentId: sid });
    await member("2");
    const r = await listChapterStudents(college, {}, su);
    expect(r.data.map((x) => [x.name, x.studentId])).toEqual([["Student 1", sid], ["Student 2", null]]);
  });
  it("CHS02 search, status filter, sort and pages work", async () => {
    for (let i = 1; i <= 12; i++) await member(String(i).padStart(2, "0"), { status: i % 3 === 0 ? "ACTIVE" : "INVITED", college: i === 2 ? "Beta Institute" : "Sample College" });
    expect((await listChapterStudents(college, { search: "s05@" }, su)).data.map((x) => x.name)).toEqual(["Student 05"]);
    expect((await listChapterStudents(college, { search: "beta" }, su)).total).toBe(1);
    expect((await listChapterStudents(college, { status: "active" }, su)).total).toBe(4);
    const p2 = await listChapterStudents(college, { page: "2", page_size: "10" }, su);
    expect([p2.total, p2.data.length, p2.page]).toEqual([12, 2, 2]);
    expect((await listChapterStudents(college, { sort: "name_desc", page_size: "1" }, su)).data[0]!.name).toBe("Student 12");
    await expect(listChapterStudents(college, { status: "gone" }, su)).rejects.toThrow();
  });
  it("CHS03 a bounced invitation shows as bounced", async () => {
    const m = await member("1");
    await db.emailMessage.create({ data: { memberId: m.id, kind: "invite", provider: "ses", providerMessageId: "msg-1", status: "BOUNCED", bounceType: "Permanent" } });
    const r = await listChapterStudents(college, {}, su);
    expect(r.data[0]!.status).toBe("bounced");
    expect((await listChapterStudents(college, { status: "bounced" }, su)).total).toBe(1);
  });
  it("CHS04 the CSV follows the filters and neutralises formula cells", async () => {
    await member("1", { name: "=cmd()", status: "ACTIVE" });
    await member("2");
    const all = await chapterStudentsCsv(college, {}, su);
    expect(all.split("\r\n")[0]).toBe("Name,Email,Mobile,College,Year of study,Status,Registered (IST)");
    expect(all).toContain("'=cmd()");
    expect(all.trim().split("\r\n")).toHaveLength(3);
    expect((await chapterStudentsCsv(college, { status: "invited" }, su)).trim().split("\r\n")).toHaveLength(2);
  });
  it("CHS05 a member's profile shows the details, chapter and sign-in methods; unknown members are not found; only a Super Admin may look", async () => {
    const m = await member("1", { status: "ACTIVE", mobile: "9000011111", whatsappOptIn: true, registeredAt: new Date("2027-01-05T10:00:00Z") });
    await db.identityLink.create({ data: { memberId: m.id, provider: "GOOGLE", providerUserId: "g-1" } });
    const p = (await getMemberProfile(m.id, su))!;
    expect(p).toMatchObject({ name: "Student 1", status: "active", chapter: { id: college, name: "Sample College" }, mobile: "9000011111", whatsappOptIn: true });
    expect(p.providers).toEqual(["GOOGLE"]);
    expect(await getMemberProfile("00000000-0000-0000-0000-000000000000", su)).toBeNull();
    const admin = asSession((await makeAdmin("ADMIN")).admin);
    await expect(listChapterStudents(college, {}, admin)).rejects.toMatchObject({ status: 403 });
    await expect(getMemberProfile(m.id, admin)).rejects.toMatchObject({ status: 403 });
    expect(await listChapterStudents("nope", {}, su).catch((e) => e.status)).toBe(404);
  });
  it("CHS06 the chapters list can be downloaded with the screen's filters", async () => {
    const all = (await chaptersCsv(su)).trim().split("\r\n");
    expect(all[0]).toBe("Chapter,Type,Seats,Seats used,Starts,Ends,Status,College admin,Admin email,Payment reference");
    expect(all).toHaveLength(4); // two colleges and the common chapter
    expect((await chaptersCsv(su, { search: "other" })).trim().split("\r\n")).toHaveLength(2);
    expect((await chaptersCsv(su, { status: "always_on" })).trim().split("\r\n")[1]).toContain("Common");
  });
});
