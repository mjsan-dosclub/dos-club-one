import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { listDegreeLinks, setDegreeDepartments } from "@/server/degree-links";
import type { SessionAdmin } from "@/server/auth/session";
import { makeAdmin, resetData } from "../helpers";

const sess = (a: { id: string; email: string; name: string }, role: "SUPER_ADMIN" | "COLLEGE_ADMIN" = "SUPER_ADMIN"): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role, totpEnabled: true, canExport: false });
let degreeId = "", d1 = "", d2 = "";

beforeEach(async () => {
  await resetData();
  await db.degreeDepartment.deleteMany();
  degreeId = (await db.degree.upsert({ where: { nameKey: "dgl test" }, create: { name: "DGL Test", nameKey: "dgl test", level: "UG" }, update: { isActive: true } })).id;
  d1 = (await db.department.upsert({ where: { nameKey: "dgl dept one" }, create: { name: "DGL Dept One", nameKey: "dgl dept one" }, update: { isActive: true } })).id;
  d2 = (await db.department.upsert({ where: { nameKey: "dgl dept two" }, create: { name: "DGL Dept Two", nameKey: "dgl dept two" }, update: { isActive: true } })).id;
});

describe("Degree and department links screen (DC-091)", () => {
  it("DGL-01 saving replaces the departments a degree offers; none ticked clears the links; the change is audited", async () => {
    const a = sess((await makeAdmin("SUPER_ADMIN")).admin);
    expect((await setDegreeDepartments(a, degreeId, [d1, d2, d1])).count).toBe(2);
    expect((await listDegreeLinks(a)).degrees.find((d) => d.id === degreeId)!.departmentIds.sort()).toEqual([d1, d2].sort());
    await setDegreeDepartments(a, degreeId, [d2]);
    expect((await listDegreeLinks(a)).degrees.find((d) => d.id === degreeId)!.departmentIds).toEqual([d2]);
    await setDegreeDepartments(a, degreeId, []);
    expect(await db.degreeDepartment.count({ where: { degreeId } })).toBe(0);
    expect(await db.auditLog.count({ where: { action: "master.degree_departments", entityId: degreeId } })).toBe(3);
  });
  it("DGL-02 Super Admin only; unknown degree or department refused and nothing changes", async () => {
    const a = sess((await makeAdmin("SUPER_ADMIN")).admin);
    await setDegreeDepartments(a, degreeId, [d1]);
    await expect(setDegreeDepartments(sess((await makeAdmin("COLLEGE_ADMIN")).admin, "COLLEGE_ADMIN"), degreeId, [d2])).rejects.toMatchObject({ status: 403 });
    await expect(setDegreeDepartments(a, "00000000-0000-0000-0000-000000000000", [d2])).rejects.toMatchObject({ status: 404 });
    await expect(setDegreeDepartments(a, degreeId, ["00000000-0000-0000-0000-000000000000"])).rejects.toMatchObject({ status: 400 });
    expect((await listDegreeLinks(a)).degrees.find((d) => d.id === degreeId)!.departmentIds).toEqual([d1]);
  });
});
