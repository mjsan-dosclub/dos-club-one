import "server-only";
import { db } from "@/lib/db";
import { HttpError } from "@/server/http";
import { ensureStudentForMember } from "@/server/member-student";
import { addItem, deleteItem, updateItem } from "@/server/profile-sections";
import { ACCOMPLISHMENT_LABEL, ACCOMPLISHMENT_TYPES, EDUCATION_LABEL, EDUCATION_LEVELS, GRADING, GRADING_LABEL, LIST_LIMITS, WORK_MODE_LABEL, WORK_MODES, type ListKind } from "@/lib/validation/profile";
import { skillCatalog } from "@/server/profile";

/** The Skills sections the phone can edit so far (DC-312). Each new section is added here when the owner asks for it. */
export const MOBILE_LIST_KINDS = ["tools", "education", "internships", "certifications", "accomplishments"] as const satisfies readonly ListKind[];
export type MobileListKind = (typeof MOBILE_LIST_KINDS)[number];

export function mobileListKind(raw: string): MobileListKind {
  if (!(MOBILE_LIST_KINDS as readonly string[]).includes(raw)) throw new HttpError(404, "Not found");
  return raw as MobileListKind;
}

type Meta = { userAgent?: string | null };
const actor = (memberId: string) => `student:${memberId}`; // the same actor text the web writes for a student

/** The student's items of one section, as the web shows them. */
export async function mobileList(kind: MobileListKind, memberId: string) {
  const studentId = await ensureStudentForMember(memberId);
  const max = LIST_LIMITS[kind];
  if (kind === "education") {
    const rows = await db.studentEducation.findMany({ where: { studentId }, orderBy: [{ endYear: "desc" }, { createdAt: "desc" }] });
    return {
      kind,
      max,
      levels: EDUCATION_LEVELS.map((value) => ({ value, label: EDUCATION_LABEL[value] })),
      gradings: GRADING.map((value) => ({ value, label: GRADING_LABEL[value] })),
      items: rows.map((e) => ({ id: e.id, level: e.level, board: e.board, institution: e.institution, course: e.course, specialization: e.specialization, medium: e.medium, startYear: e.startYear, endYear: e.endYear, ongoing: e.ongoing, gradingSystem: e.gradingSystem, score: e.score })),
    };
  }
  if (kind === "accomplishments") {
    const rows = await db.studentAccomplishment.findMany({ where: { studentId }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] });
    return {
      kind,
      max,
      types: ACCOMPLISHMENT_TYPES.map((value) => ({ value, label: ACCOMPLISHMENT_LABEL[value] })),
      items: rows.map((a) => ({ id: a.id, type: a.type, title: a.title, issuer: a.issuer, date: a.date ? a.date.toISOString().slice(0, 10) : null, url: a.url, description: a.description })),
    };
  }
  if (kind === "certifications") {
    const [rows, catalog] = await Promise.all([db.studentCertification.findMany({ where: { studentId }, orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }] }), skillCatalog()]);
    const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
    return {
      kind,
      max,
      items: rows.map((c) => ({ id: c.id, name: c.name, issuer: c.issuer, issueDate: day(c.issueDate), expiryDate: day(c.expiryDate), noExpiry: c.noExpiry, credentialId: c.credentialId, url: c.url, skillCodes: c.skillCodes })),
      catalog: catalog.map((s) => ({ code: s.code, name: s.name, category: s.subcategory.category.name })),
    };
  }
  if (kind === "internships") {
    const [rows, catalog] = await Promise.all([db.studentInternship.findMany({ where: { studentId }, orderBy: { startMonth: "desc" } }), skillCatalog()]);
    return {
      kind,
      max,
      workModes: WORK_MODES.map((value) => ({ value, label: WORK_MODE_LABEL[value] })),
      items: rows.map((i) => ({ id: i.id, organisation: i.organisation, role: i.role, location: i.location, workMode: i.workMode, startMonth: i.startMonth, endMonth: i.endMonth, stipendMonthly: i.stipendMonthly, description: i.description, skillCodes: i.skillCodes })),
      catalog: catalog.map((c) => ({ code: c.code, name: c.name, category: c.subcategory.category.name })),
    };
  }
  const rows = await db.studentTool.findMany({ where: { studentId }, orderBy: { name: "asc" } });
  return { kind, max, items: rows.map((t) => ({ id: t.id, name: t.name, version: t.version, experienceMonths: t.experienceMonths, lastUsedYear: t.lastUsedYear })) };
}

export async function mobileAddItem(kind: MobileListKind, memberId: string, body: unknown, meta: Meta) {
  const studentId = await ensureStudentForMember(memberId);
  const row = await addItem(kind, studentId, body, actor(memberId), meta);
  return { id: row.id };
}

export async function mobileUpdateItem(kind: MobileListKind, memberId: string, id: string, body: unknown, meta: Meta) {
  await updateItem(kind, await ensureStudentForMember(memberId), id, body, actor(memberId), meta);
}

export async function mobileDeleteItem(kind: MobileListKind, memberId: string, id: string, meta: Meta) {
  await deleteItem(kind, await ensureStudentForMember(memberId), id, actor(memberId), meta);
}
