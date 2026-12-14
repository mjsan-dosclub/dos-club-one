import "server-only";
import { db } from "@/lib/db";
import { PROJECT_TYPES, PROJECT_TYPE_LABEL } from "@/lib/validation/profile";
import { ensureStudentForMember } from "@/server/member-student";
import { MAX_PROJECTS, addProject, deleteProject, skillCatalog, updateProject } from "@/server/profile";

type Meta = { userAgent?: string | null };
const actor = (memberId: string) => `student:${memberId}`; // the same actor text the web writes for a student

/** The student's projects (newest first, as the web shows them), the type names and the skills they can tag (DC-314). */
export async function mobileProjects(memberId: string) {
  const studentId = await ensureStudentForMember(memberId);
  const [rows, catalog] = await Promise.all([db.studentProject.findMany({ where: { studentId }, orderBy: { createdAt: "desc" } }), skillCatalog()]);
  return {
    max: MAX_PROJECTS,
    types: PROJECT_TYPES.map((value) => ({ value, label: PROJECT_TYPE_LABEL[value] })),
    items: rows.map((p) => ({ id: p.id, title: p.title, description: p.description, url: p.url, skillCodes: p.skillCodes, projectType: p.projectType, role: p.role, startMonth: p.startMonth, endMonth: p.endMonth })),
    catalog: catalog.map((c) => ({ code: c.code, name: c.name, category: c.subcategory.category.name })),
  };
}

export async function mobileAddProject(memberId: string, body: unknown, meta: Meta) {
  const p = await addProject(await ensureStudentForMember(memberId), body, actor(memberId), meta);
  return { id: p.id };
}

export async function mobileUpdateProject(memberId: string, id: string, body: unknown, meta: Meta) {
  await updateProject(await ensureStudentForMember(memberId), id, body, actor(memberId), meta);
}

export async function mobileDeleteProject(memberId: string, id: string, meta: Meta) {
  await deleteProject(await ensureStudentForMember(memberId), id, actor(memberId), meta);
}
