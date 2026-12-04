import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { ensureStudentForMember } from "@/server/member-student";
import { resetData } from "../helpers";

let degreeId = "";
let departmentId = "";

async function member(email: string, over: Record<string, unknown> = {}) {
  return db.member.create({
    data: { name: "Asha Test", email, emailKey: normaliseEmail(email), mobile: "9000012345", yearOfStudy: "2nd year", college: "Sample College", courseStartYear: 2025, passOutYear: 2029, degreeId, departmentId, registeredAt: new Date(), ...over },
  });
}

beforeEach(async () => {
  await resetData();
  await db.member.deleteMany();
  degreeId = (await db.degree.upsert({ where: { nameKey: "b.e." }, create: { name: "B.E.", nameKey: "b.e.", level: "UG" }, update: {} })).id;
  departmentId = (await db.department.upsert({ where: { nameKey: "computer science" }, create: { name: "Computer Science", nameKey: "computer science" }, update: {} })).id;
  if (!(await db.studentStatus.findFirst({ where: { isDefault: true } }))) await db.studentStatus.create({ data: { name: "Active", nameKey: "active-test", isDefault: true } });
});

describe("Skills record for a One student (DC-072, option A)", () => {
  it("MS01 creates one Student for the member, linked, with code, chapter and graduation year; a second call returns the same one", async () => {
    const m = await member("asha@college.example.test");
    const a = await ensureStudentForMember(m.id);
    const b = await ensureStudentForMember(m.id);
    expect(b).toBe(a);
    const s = await db.student.findUniqueOrThrow({ where: { id: a }, include: { chapter: true } });
    expect(s).toMatchObject({ fullName: "Asha Test", email: "asha@college.example.test", phone: "9000012345", graduationYear: 2029, yearOfStudy: 2 });
    expect(s.studentCode).toMatch(/^DOS-\d{4}-\d{5}$/);
    expect(s.chapterId).toBe("common"); // a member with no chapter is in DOS Club
    expect(s.institutionId).toBeNull();
    expect(await db.student.count()).toBe(1);
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).studentId).toBe(a);
  });
  it("MS02 an existing Student with the same email is linked, not duplicated", async () => {
    const m = await member("asha@college.example.test");
    await ensureStudentForMember(m.id);
    await db.member.update({ where: { id: m.id }, data: { studentId: null } });
    const again = await ensureStudentForMember(m.id);
    expect(await db.student.count()).toBe(1);
    expect((await db.student.findUniqueOrThrow({ where: { id: again } })).email).toBe("asha@college.example.test");
  });
  it("MS03 a mobile number already on another Student is refused with a plain message and creates nothing", async () => {
    const first = await member("a@college.example.test");
    await ensureStudentForMember(first.id);
    const second = await member("b@college.example.test");
    await expect(ensureStudentForMember(second.id)).rejects.toThrow(/mobile/i);
    expect(await db.student.count()).toBe(1);
  });
  it("MS04 a member who has not finished the profile has no Skills record", async () => {
    const m = await member("c@college.example.test", { degreeId: null });
    await expect(ensureStudentForMember(m.id)).rejects.toThrow(/profile/i);
    expect(await db.student.count()).toBe(0);
  });
  it("MS05 a Passed out member has no year of study but keeps the graduation year", async () => {
    const m = await member("d@college.example.test", { yearOfStudy: "Passed out", passOutYear: 2026, courseStartYear: 2022 });
    const s = await db.student.findUniqueOrThrow({ where: { id: await ensureStudentForMember(m.id) } });
    expect(s.yearOfStudy).toBeNull();
    expect(s.graduationYear).toBe(2026);
  });

  it("MS01b a member of a college chapter gets a student in that chapter", async () => {
    const c = await db.chapter.create({ data: { name: "Sample College", seats: 10, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
    const m = await member("ravi@college.example.test", { chapterId: c.id });
    const s = await db.student.findUniqueOrThrow({ where: { id: await ensureStudentForMember(m.id) } });
    expect(s.chapterId).toBe(c.id);
  });
});
