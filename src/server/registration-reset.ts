import "server-only";
import { db } from "@/lib/db";
import { audit } from "./audit";
import type { SessionAdmin } from "./auth/session";
import { HttpError } from "./http";
import { sendEmail } from "./email/send";
import { emailAssets, registrationReset } from "./email/templates";
import type { MailDeps } from "./registration-mail";
import { runtimeFlags, zoomMayRegister } from "./runtime-flags";

/** DC-248: for a student who filled the first-time form wrongly. Super Admin or Admin (never the read-only Viewer) puts them back to "not registered":
 *  the form opens again at their next sign-in with the old answers filled in. The student record, code, Skills data and certificates stay. An email tells them they can do the step now.
 *  A failed email never undoes the reset. */
export async function resetRegistration(memberId: string, actor: SessionAdmin, meta: { ip?: string; userAgent?: string | null }, deps: MailDeps = {}): Promise<void> {
  if (actor.role !== "SUPER_ADMIN" && actor.role !== "ADMIN") throw new HttpError(403, "Only a Super Admin or an Admin can do this");
  const m = await db.member.findUnique({ where: { id: memberId } });
  if (!m || m.status === "DEACTIVATED") throw new HttpError(404, "Member not found");
  if (!m.registeredAt) throw new HttpError(409, "This member has not registered yet, or is already waiting to register again.");
  await db.$transaction(async (tx) => {
    await tx.member.update({ where: { id: m.id }, data: { registeredAt: null } });
    await audit(tx, { actorId: actor.id, action: "student.registration_reset", entity: "member", entityId: m.id, before: { registered: true }, after: { registered: false }, ip: meta.ip, userAgent: meta.userAgent });
  });
  try {
    if (!zoomMayRegister(deps.flags ?? runtimeFlags(), { email: m.email, isTest: false })) return; // off the live site only the test list gets email
    const origin = (deps.origin ?? process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
    emailAssets.logoUrl = origin.startsWith("https://") ? `${origin}/brand/dos-club-logo.png` : undefined;
    const mail = registrationReset({ firstName: m.name.split(" ")[0] || m.name, signInUrl: `${origin}/sign-in` });
    const res = await (deps.mail ?? sendEmail)({ to: { email: m.email, name: m.name }, subject: mail.subject, text: mail.text, html: mail.html });
    if (res.ok) await db.emailMessage.create({ data: { provider: res.provider, providerMessageId: res.id, kind: "registration_reset", memberId: m.id } });
    else console.warn(`registration: reset email not sent, reason ${res.reason}`);
  } catch (e) {
    console.warn(`registration: reset email failed with ${e instanceof Error ? e.name : "an error"}`);
  }
}
