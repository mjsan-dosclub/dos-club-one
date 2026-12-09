import "server-only";
import { db } from "@/lib/db";
import { joinedYearOfStudy } from "../joining";
import { notifyNewRegistration } from "@/server/registration-mail";
import { ensureStudentForMember } from "@/server/member-student";
import { checkYears, profileYearsSchema, registrationSchema, yearOptionsFor } from "@/lib/validation/member";

/** The first message per field. The start-before-passing-out rule is a whole-form check that zod skips while another field is wrong, so it is added here: the student sees every problem at once (DC-242). */
function schemaErrors(issues: { path: PropertyKey[]; message: string }[], input: unknown): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const i of issues) errors[String(i.path[0] ?? "form")] ??= i.message;
  const v = (input ?? {}) as { courseStartYear?: unknown; passOutYear?: unknown };
  if (typeof v.courseStartYear === "number" && typeof v.passOutYear === "number" && v.passOutYear <= v.courseStartYear) errors.courseStartYear ??= "Start year must be before the passing-out year";
  return errors;
}

export type RegisterResult = { ok: true } | { ok: false; errors: Record<string, string> };

/** First-time registration: one time only. Email is never taken from the form. */
export async function registerMember(memberId: string, input: unknown, now = new Date()): Promise<RegisterResult> {
  const parsed = registrationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: schemaErrors(parsed.error.issues, input) };
  }
  const d = parsed.data;
  if (!(await mastersExist(d.degreeId, d.departmentId))) return { ok: false, errors: { degreeId: "Select a degree from the list" } };
  // A college chapter student is studying, so Passed out is for B2C members only (DC-066); checked here, not just in the form.
  const mem = await db.member.findUnique({ where: { id: memberId }, select: { passOutYear: true, yearOfStudy: true, chapter: { select: { kind: true, name: true } } } });
  const kind = mem?.chapter?.kind;
  if (!yearOptionsFor(kind).includes(d.yearOfStudy)) return { ok: false, errors: { yearOfStudy: "Select your year" } };
  // A year already on the member (sent by OSF with the joining payment, DC-213) is final: it decided the price, so the form cannot change it.
  const passOutYear = mem?.passOutYear ?? d.passOutYear;
  // The year of study OSF sent with the payment is final too (DC-218): a member who joined as Passed out stays Passed out and has no year limits.
  const yearOfStudy = mem?.yearOfStudy ?? (await joinedYearOfStudy(memberId)) ?? d.yearOfStudy;
  const yearErrors = checkYears({ courseStartYear: d.courseStartYear, passOutYear }, yearOfStudy === "Passed out", now);
  if (mem?.passOutYear != null) { delete yearErrors.passOutYear; if (mem.passOutYear <= d.courseStartYear) yearErrors.courseStartYear = "Start year must be before the passing-out year"; } // OSF already checked the stored year
  if (Object.keys(yearErrors).length) return { ok: false, errors: yearErrors };
  if (await mobileUsedByAnotherStudent(d.mobile, (await db.member.findUnique({ where: { id: memberId }, select: { email: true } }))?.email)) return { ok: false, errors: { mobile: MOBILE_TAKEN } };
  // Only an active member who has not registered yet; the condition is in the update so two tabs cannot both win.
  const r = await db.member.updateMany({
    where: { id: memberId, registeredAt: null, status: { not: "DEACTIVATED" } },
    data: { name: d.fullName, mobile: d.mobile, yearOfStudy, courseStartYear: d.courseStartYear, passOutYear, degreeId: d.degreeId, departmentId: d.departmentId, college: mem?.chapter?.name ?? d.college, whatsappOptIn: d.whatsappOptIn, consentedAt: now, registeredAt: now },
  });
  if (r.count !== 1) return { ok: false, errors: { form: "Registration is already complete or not available for this account." } };
  await createStudentRecord(memberId, true);
  await notifyNewRegistration(memberId); // DC-243: the DOS Club inbox hears about it; a failure never undoes registration
  return { ok: true };
}

/** A registered student who has no years yet (DC-069): the same two mandatory fields, saved once; the gate then opens. */
export async function completeProfileYears(memberId: string, input: unknown, now = new Date()): Promise<RegisterResult> {
  const parsed = profileYearsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: schemaErrors(parsed.error.issues, input) };
  }
  if (!(await mastersExist(parsed.data.degreeId, parsed.data.departmentId))) return { ok: false, errors: { degreeId: "Select a degree from the list" } };
  const mem = await db.member.findUnique({ where: { id: memberId }, select: { passOutYear: true, yearOfStudy: true, email: true, chapter: { select: { name: true } } } });
  if (await mobileUsedByAnotherStudent(parsed.data.mobile, mem?.email)) return { ok: false, errors: { mobile: MOBILE_TAKEN } };
  const have = mem?.passOutYear ?? null; // a stored year is final (DC-213)
  const passOutYear = have ?? parsed.data.passOutYear;
  const yearErrors = checkYears({ courseStartYear: parsed.data.courseStartYear, passOutYear }, ((mem?.yearOfStudy ?? (await joinedYearOfStudy(memberId))) === "Passed out"), now);
  if (have != null) { delete yearErrors.passOutYear; if (have <= parsed.data.courseStartYear) yearErrors.courseStartYear = "Start year must be before the passing-out year"; }
  if (Object.keys(yearErrors).length) return { ok: false, errors: yearErrors };
  const r = await db.member.updateMany({
    where: { id: memberId, registeredAt: { not: null }, status: { not: "DEACTIVATED" }, OR: [{ courseStartYear: null }, { passOutYear: null }, { degreeId: null }, { departmentId: null }, { mobile: null }, { mobile: "" }, { college: null }, { college: "" }] },
    data: { mobile: parsed.data.mobile, college: mem?.chapter?.name ?? parsed.data.college, courseStartYear: parsed.data.courseStartYear, passOutYear, degreeId: parsed.data.degreeId, departmentId: parsed.data.departmentId },
  });
  if (r.count !== 1) return { ok: false, errors: { form: "Your profile is already complete or not available for this account." } };
  await createStudentRecord(memberId);
  return { ok: true };
}

/** The Skills record and the row on the admin Students list are made as soon as the profile is complete (DC-240), not when the student first opens Skills. A failure never undoes the registration: the Skills pages try again. */
async function createStudentRecord(memberId: string, syncExisting = false) {
  try {
    await ensureStudentForMember(memberId);
    if (syncExisting) await syncStudentFromMember(memberId);
  } catch { /* retried when the student opens Skills */ }
}

/** After a reset (DC-248) the student fills the form again: the same Student record takes the new answers, so no second record and no new code. */
async function syncStudentFromMember(memberId: string) {
  const m = await db.member.findUnique({ where: { id: memberId } });
  if (!m?.studentId || !m.mobile || !m.degreeId || !m.departmentId || !m.passOutYear) return;
  const year = Number(m.yearOfStudy?.[0]);
  await db.student.update({ where: { id: m.studentId }, data: { fullName: m.name, phone: m.mobile, degreeId: m.degreeId, departmentId: m.departmentId, graduationYear: m.passOutYear, yearOfStudy: year >= 1 && year <= 4 ? year : null } });
}

const MOBILE_TAKEN = "This mobile number is already used by another student. Ask your college admin to check it.";
/** Skills needs one Student per mobile number, so a number on another Student is refused at sign-in rather than failing later. A Student with this member's own email is the same person. */
async function mobileUsedByAnotherStudent(mobile: string, email: string | null | undefined): Promise<boolean> {
  const s = await db.student.findFirst({ where: { phone: mobile }, select: { email: true } });
  return !!s && s.email.trim().toLowerCase() !== (email ?? "").trim().toLowerCase();
}

/** The chosen degree and department must be active rows of the masters, never free text, and the department must belong to the degree when the degree lists its departments (DC-075). */
async function mastersExist(degreeId: string, departmentId: string): Promise<boolean> {
  const [d, p] = await Promise.all([db.degree.count({ where: { id: degreeId, isActive: true } }), db.department.count({ where: { id: departmentId, isActive: true } })]);
  if (d !== 1 || p !== 1) return false;
  const offered = await db.degreeDepartment.findMany({ where: { degreeId }, select: { departmentId: true } });
  return offered.length === 0 || offered.some((o) => o.departmentId === departmentId);
}
