import "server-only";
import { db } from "@/lib/db";
import { registrationSchema } from "@/lib/validation/member";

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
  // Only an active member who has not registered yet; the condition is in the update so two tabs cannot both win.
  const r = await db.member.updateMany({
    where: { id: memberId, registeredAt: null, status: { not: "DEACTIVATED" } },
    data: { name: d.fullName, mobile: d.mobile, yearOfStudy: d.yearOfStudy, college: d.college, whatsappOptIn: d.whatsappOptIn, consentedAt: now, registeredAt: now },
  });
  return r.count === 1 ? { ok: true } : { ok: false, errors: { form: "Registration is already complete or not available for this account." } };
}
