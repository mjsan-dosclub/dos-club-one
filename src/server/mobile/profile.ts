import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/server/audit";
import { HttpError } from "@/server/http";
import { ensureStudentForMember } from "@/server/member-student";
import { linksSchema } from "@/server/profile";

/** Board M30 (My profile). Name, email, college, year, passing-out year, degree and department are shown, never changed here (DC-293). */
export async function mobileProfile(memberId: string) {
  const m = await db.member.findUniqueOrThrow({ where: { id: memberId } });
  const [degree, department, student] = await Promise.all([
    m.degreeId ? db.degree.findUnique({ where: { id: m.degreeId }, select: { name: true } }) : null,
    m.departmentId ? db.department.findUnique({ where: { id: m.departmentId }, select: { name: true } }) : null,
    m.studentId ? db.student.findUnique({ where: { id: m.studentId }, select: { linkedinUrl: true, githubUrl: true } }) : null,
  ]);
  return {
    name: m.name,
    email: m.email,
    mobile: m.mobile,
    college: m.college,
    yearOfStudy: m.yearOfStudy,
    passOutYear: m.passOutYear,
    degree: degree?.name ?? null,
    department: department?.name ?? null,
    linkedinUrl: student?.linkedinUrl ?? null,
    githubUrl: student?.githubUrl ?? null,
    whatsappOptIn: m.whatsappOptIn,
  };
}

const required = (label: string) => z.string({ error: `${label} is required` });
const schema = z
  .object({
    mobile: z.string().regex(/^\d{10}$/, "Enter a 10-digit mobile number"),
    linkedinUrl: required("LinkedIn profile"),
    githubUrl: z.string().default(""), // optional (owner, DC-294)
    whatsappOptIn: z.boolean(),
  })
  .strict();

/** Saves the four fields the phone may change. Links are the same Student fields the web profile edits; the mobile number keeps Member and Student in step. */
export async function updateMobileProfile(memberId: string, raw: unknown, meta: { ip?: string; userAgent?: string | null } = {}) {
  const d = schema.parse(raw);
  const fields: Record<string, string> = {};
  const links = linksSchema.pick({ linkedinUrl: true, githubUrl: true });
  for (const k of ["linkedinUrl", "githubUrl"] as const) {
    if (k === "githubUrl" && d.githubUrl.trim() === "") continue; // GitHub may stay empty
    const r = links.shape[k].safeParse(d[k]);
    if (!r.success || !r.data) fields[k] = d[k].trim() === "" ? "LinkedIn profile is required" : (r.error?.issues[0]?.message ?? "Check this link");
  }
  const m = await db.member.findUniqueOrThrow({ where: { id: memberId }, select: { email: true, mobile: true, whatsappOptIn: true } });
  const clash = await db.student.findFirst({ where: { phone: d.mobile, NOT: { email: { equals: m.email.trim(), mode: "insensitive" } } }, select: { id: true } });
  const clashMember = await db.member.findFirst({ where: { mobile: d.mobile, NOT: { id: memberId } }, select: { id: true } });
  if (clash || clashMember) fields.mobile = "This mobile number is already used by another student. Ask your college admin to check it.";
  if (Object.keys(fields).length) throw new HttpError(400, "Check the highlighted fields", { fields });

  const studentId = await ensureStudentForMember(memberId);
  const before = await db.student.findUniqueOrThrow({ where: { id: studentId }, select: { linkedinUrl: true, githubUrl: true } });
  await db.$transaction(async (tx) => {
    await tx.member.update({ where: { id: memberId }, data: { mobile: d.mobile, whatsappOptIn: d.whatsappOptIn } });
    await tx.student.update({ where: { id: studentId }, data: { phone: d.mobile, linkedinUrl: d.linkedinUrl.trim(), githubUrl: d.githubUrl.trim() || null, version: { increment: 1 } } });
    await audit(tx, { actorId: `member:${memberId}`, action: "mobile.profile", entity: "member", entityId: memberId, before: { ...before, mobile: m.mobile, whatsappOptIn: m.whatsappOptIn }, after: { linkedinUrl: d.linkedinUrl, githubUrl: d.githubUrl.trim() || null, mobile: d.mobile, whatsappOptIn: d.whatsappOptIn }, ip: meta.ip, userAgent: meta.userAgent });
  });
}
