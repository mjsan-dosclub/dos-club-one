import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { resetData, seedMasters } from "../helpers";

beforeEach(async () => {
  await resetData();
});

async function base() {
  const m = await seedMasters();
  return { m, data: { studentCode: "STC-TEST-1", fullName: "Chapter Sample", email: "stc1@example.test", phone: "+919000000901", degreeId: m.degree.id, departmentId: m.cse.id, statusId: m.active.id, graduationYear: 2028 } };
}

describe("Student chapter column (expand step, DC-140)", () => {
  it("STC-01 a student can be saved with a chapter and no institution", async () => {
    const c = await db.chapter.create({ data: { name: "Sample College", seats: 10, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
    const { data } = await base();
    const s = await db.student.create({ data: { ...data, chapterId: c.id } });
    const back = await db.student.findUniqueOrThrow({ where: { id: s.id }, include: { chapter: true } });
    expect(back.institutionId).toBeNull();
    expect(back.chapter?.name).toBe("Sample College");
  });

  it("the chapter must exist", async () => {
    const { data } = await base();
    await expect(db.student.create({ data: { ...data, chapterId: "no-such-chapter" } })).rejects.toThrow();
  });

  it("a student can still be saved with an institution and no chapter, until the contract step", async () => {
    const { m, data } = await base();
    const s = await db.student.create({ data: { ...data, institutionId: m.inst.id } });
    expect(s.chapterId).toBeNull();
  });
});
