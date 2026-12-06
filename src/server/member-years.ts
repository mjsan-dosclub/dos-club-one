import "server-only";
import { db } from "@/lib/db";
import { reasonSchema } from "@/lib/certificate";
import { yearWindow } from "@/lib/validation/member";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { HttpError } from "./http";

type Meta = { ip?: string | null; userAgent?: string | null };

/**
 * The passing-out year is stored once, when the member joins or registers, and the member cannot change it afterwards (DC-213; OSF says "You cannot change this after you register. It decides your price.").
 * Only a Super Admin changes it, with a reason, and it is logged. TODO(QUESTION) OQ-199: there is no screen for this yet.
 */
export async function changePassOutYear(actor: SessionAdmin, memberId: string, year: number, reason: string, meta: Meta = {}, now = new Date()) {
  if (actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can change the passing-out year.");
  const why = reasonSchema.safeParse(reason);
  if (!why.success) throw new HttpError(422, why.error.issues[0]?.message ?? "Give a reason.");
  const { min, max } = yearWindow(now);
  if (!Number.isInteger(year) || year < min || year > max) throw new HttpError(422, `Enter a year between ${min} and ${max}`);
  const m = await db.member.findUnique({ where: { id: memberId }, select: { passOutYear: true, courseStartYear: true } });
  if (!m) throw new HttpError(404, "Student not found");
  if (m.courseStartYear != null && year < m.courseStartYear) throw new HttpError(422, "Passing-out year cannot be before the start year");
  await db.$transaction(async (tx) => {
    await tx.member.update({ where: { id: memberId }, data: { passOutYear: year } });
    await audit(tx, { actorId: actor.id, action: "member.pass_out_year_change", entity: "member", entityId: memberId, before: { passOutYear: m.passOutYear }, after: { passOutYear: year }, reason: why.data, ip: meta.ip, userAgent: meta.userAgent });
  });
}
