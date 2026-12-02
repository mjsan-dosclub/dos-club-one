import "server-only";
import { db } from "@/lib/db";
import { nameKey } from "@/lib/normalize";
import { HttpError } from "./http";
import { nextStudentCode } from "./students";

// The Skills record of a One student (DC-072, option A). One's members sign in with Google, Microsoft or GitHub; the Skills pages
// (profile, career plan, internships) use the older Student table. This finds or creates that Student for a member, once.

const yearNumber = (label: string | null) => {
  const n = Number(label?.[0]);
  return n >= 1 && n <= 4 ? n : null; // "Passed out" has no year of study
};

/** The Student id for this member. Safe to call repeatedly and at the same time. */
export async function ensureStudentForMember(memberId: string): Promise<string> {
  const m = await db.member.findUnique({ where: { id: memberId }, include: { chapter: true } });
  if (!m || m.status === "DEACTIVATED") throw new HttpError(403, "Not allowed");
  if (m.studentId) return m.studentId;
  if (!m.registeredAt || !m.mobile || !m.college || !m.courseStartYear || !m.passOutYear || !m.degreeId || !m.departmentId) {
    throw new HttpError(409, "Complete your profile first");
  }
  const { courseStartYear, passOutYear, degreeId, departmentId, mobile, college } = { ...m, courseStartYear: m.courseStartYear, passOutYear: m.passOutYear, degreeId: m.degreeId, departmentId: m.departmentId, mobile: m.mobile, college: m.college };
  try {
    const studentId = await db.$transaction(async (tx) => {
      const existing = await tx.student.findFirst({ where: { email: { equals: m.email.trim(), mode: "insensitive" } }, select: { id: true } });
      let id = existing?.id;
      if (!id) {
        if (await tx.student.findFirst({ where: { phone: mobile }, select: { id: true } })) throw new HttpError(409, "This mobile number is already used by another student. Ask your college admin to check it.");
        const institution = await tx.institution.upsert({ where: { nameKey: nameKey(college) }, create: { name: college.trim(), nameKey: nameKey(college) }, update: {} });
        const batchCode = m.chapter ? m.chapter.name : `DOS Club ${courseStartYear}`;
        const batchYear = m.chapter ? m.chapter.startsOn.getUTCFullYear() : courseStartYear;
        const batch = await tx.batch.upsert({ where: { codeKey: nameKey(batchCode) }, create: { batchCode, codeKey: nameKey(batchCode), year: batchYear }, update: {} });
        const status = (await tx.studentStatus.findFirst({ where: { isDefault: true } })) ?? (await tx.studentStatus.findFirstOrThrow({ where: { isActiveState: true } }));
        const created = await tx.student.create({
          data: {
            studentCode: await nextStudentCode(tx, batch.year), fullName: m.name, email: m.email.trim().toLowerCase(), phone: mobile,
            institutionId: institution.id, degreeId, departmentId, yearOfStudy: yearNumber(m.yearOfStudy), graduationYear: passOutYear, batchId: batch.id, statusId: status.id,
          },
        });
        id = created.id;
      }
      await tx.member.update({ where: { id: memberId }, data: { studentId: id } });
      return id;
    });
    return studentId;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    // Two requests at once: the other one won; use its result.
    const again = await db.member.findUnique({ where: { id: memberId }, select: { studentId: true } });
    if (again?.studentId) return again.studentId;
    throw e;
  }
}
