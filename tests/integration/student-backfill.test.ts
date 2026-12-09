import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { backfillStudents } from "../../scripts/backfill-students";
import { resetData } from "../helpers";

let degreeId = "", departmentId = "";
const mk = (email: string, over: Record<string, unknown> = {}) => db.member.create({
  data: { name: "Asha Test", email, emailKey: normaliseEmail(email), mobile: "9000012345", college: "Sample College", courseStartYear: 2025, passOutYear: 2029, degreeId, departmentId, registeredAt: new Date(), ...over },
});

beforeEach(async () => {
  await resetData();
  await db.member.deleteMany();
  degreeId = (await db.degree.upsert({ where: { nameKey: "bkf-degree" }, create: { name: "Bkf Degree", nameKey: "bkf-degree", level: "UG" }, update: {} })).id;
  departmentId = (await db.department.upsert({ where: { nameKey: "computer science" }, create: { name: "Computer Science", nameKey: "computer science" }, update: {} })).id;
  if (!(await db.studentStatus.findFirst({ where: { isDefault: true } }))) await db.studentStatus.create({ data: { name: "Active", nameKey: "active-test", isDefault: true } });
});

describe("Student records for members who have none (DC-240)", () => {
  it("BKS01 counts first, writes only with yes, skips incomplete, deactivated and already-linked members, and reports a clash by reason only", async () => {
    await mk("a@college.example.test");
    await mk("b@college.example.test", { mobile: "9000012346" });
    await mk("clash@college.example.test", { mobile: "9000012345" }); // same mobile as the first: refused, not created
    await mk("incomplete@college.example.test", { mobile: null });
    await mk("gone@college.example.test", { mobile: "9000012347", status: "DEACTIVATED" });
    const dry = await backfillStudents(false);
    expect(dry).toMatchObject({ found: 3, created: 0 });
    expect(await db.student.count()).toBe(0);
    const done = await backfillStudents(true);
    expect(done.created).toBe(2);
    expect(Object.values(done.failed)).toEqual([1]);
    expect(Object.keys(done.failed)[0]).toMatch(/already used/i);
    expect(await db.student.count()).toBe(2);
    const again = await backfillStudents(true); // repeat: only the clash is still waiting
    expect(again.found).toBe(1);
    expect(await db.student.count()).toBe(2);
  });
});
