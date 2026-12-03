import "server-only";
import { db } from "@/lib/db";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { HttpError } from "./http";

// Degree and department links (DC-075, DC-091): which departments a degree offers in the student profile. A degree with no links offers every department.
type Meta = { ip?: string | null; userAgent?: string | null };
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can change degree and department links");
};

export type DegreeLinkRow = { id: string; name: string; level: string; isActive: boolean; departmentIds: string[] };
export type DepartmentChoice = { id: string; name: string; isActive: boolean };

export async function listDegreeLinks(actor: SessionAdmin): Promise<{ degrees: DegreeLinkRow[]; departments: DepartmentChoice[] }> {
  requireSuper(actor);
  const [degrees, departments, links] = await Promise.all([
    db.degree.findMany({ orderBy: [{ level: "asc" }, { name: "asc" }], select: { id: true, name: true, level: true, isActive: true } }),
    db.department.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, isActive: true } }),
    db.degreeDepartment.findMany({ select: { degreeId: true, departmentId: true } }),
  ]);
  return { degrees: degrees.map((d) => ({ ...d, departmentIds: links.filter((l) => l.degreeId === d.id).map((l) => l.departmentId) })), departments };
}

/** Replaces the departments one degree offers. An empty list means "every department". */
export async function setDegreeDepartments(actor: SessionAdmin, degreeId: string, departmentIds: string[], meta: Meta = {}) {
  requireSuper(actor);
  const ids = [...new Set(departmentIds)];
  const [degree, found] = await Promise.all([
    db.degree.findUnique({ where: { id: degreeId }, select: { id: true, name: true } }),
    db.department.count({ where: { id: { in: ids } } }),
  ]);
  if (!degree) throw new HttpError(404, "That degree does not exist.");
  if (found !== ids.length) throw new HttpError(400, "Choose departments from the list.");
  await db.$transaction(async (tx) => {
    const before = (await tx.degreeDepartment.findMany({ where: { degreeId }, select: { departmentId: true } })).map((r) => r.departmentId);
    await tx.degreeDepartment.deleteMany({ where: { degreeId } });
    if (ids.length) await tx.degreeDepartment.createMany({ data: ids.map((departmentId) => ({ degreeId, departmentId })) });
    await audit(tx, { actorId: actor.id, action: "master.degree_departments", entity: "master:degree", entityId: degreeId, before: { departments: before.length }, after: { departments: ids.length, degree: degree.name }, ...meta });
  });
  return { count: ids.length };
}
