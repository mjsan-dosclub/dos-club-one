import "server-only";
import { db } from "@/lib/db";
import { profileYearsSchema, registrationSchema, yearOptionsFor } from "@/lib/validation/member";

export type RegisterResult = { ok: true } | { ok: false; errors: Record<string, string> };

/** First-time registration: one time only. Email is never taken from the form. */
export async function registerMember(memberId: string, input: unknown, now = new Date()): Promise<RegisterResult> {
  const parsed = registrationSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0] ?? "form")] ??= i.message;
    return { ok: false, errors };
  }
  const d = parsed.data;
  // A college chapter student is studying, so Passed out is for B2C members only (DC-066); checked here, not just in the form.
  const kind = (await db.member.findUnique({ where: { id: memberId }, select: { chapter: { select: { kind: true } } } }))?.chapter?.kind;
  if (!yearOptionsFor(kind).includes(d.yearOfStudy)) return { ok: false, errors: { yearOfStudy: "Select your year" } };
  // Only an active member who has not registered yet; the condition is in the update so two tabs cannot both win.
  const r = await db.member.updateMany({
    where: { id: memberId, registeredAt: null, status: { not: "DEACTIVATED" } },
    data: { name: d.fullName, mobile: d.mobile, yearOfStudy: d.yearOfStudy, courseStartYear: d.courseStartYear, passOutYear: d.passOutYear, college: d.college, whatsappOptIn: d.whatsappOptIn, consentedAt: now, registeredAt: now },
  });
  return r.count === 1 ? { ok: true } : { ok: false, errors: { form: "Registration is already complete or not available for this account." } };
}

/** A registered student who has no years yet (DC-069): the same two mandatory fields, saved once; the gate then opens. */
export async function completeProfileYears(memberId: string, input: unknown): Promise<RegisterResult> {
  const parsed = profileYearsSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0] ?? "form")] ??= i.message;
    return { ok: false, errors };
  }
  const r = await db.member.updateMany({
    where: { id: memberId, registeredAt: { not: null }, courseStartYear: null, status: { not: "DEACTIVATED" } },
    data: { courseStartYear: parsed.data.courseStartYear, passOutYear: parsed.data.passOutYear },
  });
  return r.count === 1 ? { ok: true } : { ok: false, errors: { form: "Your profile is already complete or not available for this account." } };
}
