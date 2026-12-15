import "server-only";
import { db } from "@/lib/db";
import { ensureStudentForMember } from "@/server/member-student";
import { saveSelfRatings, skillCatalog } from "@/server/profile";

type Meta = { userAgent?: string | null };

/** Skills with levels on the phone (DC-313): the student's own skills, the level names and the skills they can still add. */
export async function mobileSkillLevels(memberId: string) {
  const studentId = await ensureStudentForMember(memberId);
  const [rows, levels, catalog] = await Promise.all([
    db.studentSkill.findMany({ where: { studentId, skill: { isActive: true } }, select: { skillCode: true, selfLevel: true, verifiedLevel: true, skill: { select: { name: true } } }, orderBy: { skill: { name: "asc" } } }),
    db.ontLevel.findMany({ orderBy: { n: "asc" }, select: { n: true, name: true } }),
    skillCatalog(),
  ]);
  return {
    levels: levels.map((l) => ({ n: l.n, name: l.name })),
    skills: rows.map((r) => ({ code: r.skillCode, name: r.skill.name, self: r.selfLevel, verified: r.verifiedLevel })),
    catalog: catalog.map((c) => ({ code: c.code, name: c.name, category: c.subcategory.category.name })),
  };
}

/** Saves the student's own levels with the web's code (rules, audit row and all). */
export async function mobileSaveSkillLevels(memberId: string, body: unknown, meta: Meta) {
  await saveSelfRatings(await ensureStudentForMember(memberId), body, `student:${memberId}`, meta);
}
