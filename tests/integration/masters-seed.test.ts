import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { DEGREE_LINKS, seedDegreesAndDepartments } from "../../prisma/seed-masters";
import { registerMember } from "@/server/identity/register";
import { normaliseEmail } from "@/server/identity/resolve";

const asScript = db as unknown as Parameters<typeof seedDegreesAndDepartments>[0];

describe("degrees and departments (DC-075)", () => {
  it("MSD01 the seed adds engineering and arts and science degrees with their departments, and running it again changes nothing", async () => {
    await seedDegreesAndDepartments(asScript);
    const counts = async () => [await db.degree.count(), await db.department.count(), await db.degreeDepartment.count()];
    const first = await counts();
    await seedDegreesAndDepartments(asScript);
    expect(await counts()).toEqual(first);
    const be = await db.degree.findUniqueOrThrow({ where: { nameKey: "b.e." } });
    const cs = await db.department.findUniqueOrThrow({ where: { nameKey: "computer science and engineering" } });
    expect(await db.degreeDepartment.count({ where: { degreeId: be.id, departmentId: cs.id } })).toBe(1);
    expect(DEGREE_LINKS.map((d) => d.name)).toEqual(expect.arrayContaining(["B.E.", "B.Tech", "B.Sc", "BCA", "B.Com", "M.Sc", "MCA"]));
    const bca = await db.degree.findUniqueOrThrow({ where: { nameKey: "bca" } });
    expect(await db.degreeDepartment.count({ where: { degreeId: bca.id, departmentId: cs.id } })).toBe(0); // engineering departments do not belong to BCA
  });

  it("MSD02 the profile accepts a department that belongs to the degree, refuses one that does not, and accepts any department for a degree with no list", async () => {
    await seedDegreesAndDepartments(asScript);
    const be = await db.degree.findUniqueOrThrow({ where: { nameKey: "b.e." } });
    const cse = await db.department.findUniqueOrThrow({ where: { nameKey: "computer science and engineering" } });
    const tamil = await db.department.findUniqueOrThrow({ where: { nameKey: "tamil" } });
    const unlisted = await db.degree.upsert({ where: { nameKey: "msd-unlisted" }, create: { name: "MSD Unlisted", nameKey: "msd-unlisted", level: "UG" }, update: { isActive: true } });
    await db.member.deleteMany({ where: { emailKey: { startsWith: "msd" } } });
    await db.student.deleteMany({ where: { phone: { in: ["9000099901", "9000099902"] } } }); // registration now makes a Student record (DC-240)
    const mk = (n: number) => db.member.create({ data: { name: "M", email: `msd${n}@college.example.test`, emailKey: normaliseEmail(`msd${n}@college.example.test`) } });
    const y = new Date().getFullYear();
    const form = { fullName: "Asha", mobile: "9000099901", yearOfStudy: "1st year", college: "Sample College", whatsappOptIn: false, consent: true, courseStartYear: y, passOutYear: y + 4 };
    const a = await mk(1);
    expect((await registerMember(a.id, { ...form, degreeId: be.id, departmentId: tamil.id })).ok).toBe(false);
    expect((await registerMember(a.id, { ...form, degreeId: be.id, departmentId: cse.id })).ok).toBe(true);
    const b = await mk(2);
    expect((await registerMember(b.id, { ...form, mobile: "9000099902", degreeId: unlisted.id, departmentId: tamil.id })).ok).toBe(true);
    await db.member.deleteMany({ where: { emailKey: { startsWith: "msd" } } });
    await db.student.deleteMany({ where: { phone: { in: ["9000099901", "9000099902"] } } }); // registration now makes a Student record (DC-240)
  });
});
