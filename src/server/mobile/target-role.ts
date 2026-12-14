import "server-only";
import { z } from "zod";
import { searchRoles } from "@/lib/role-search";
import { db } from "@/lib/db";
import { roleOptions } from "@/server/ontology/queries";
import { ensureStudentForMember } from "@/server/member-student";
import { setTargetRole } from "@/server/profile";
import { parseOrThrow } from "@/server/validate";

type Meta = { userAgent?: string | null };

/**
 * Target role on the phone (DC-325): the current role and roles found with everyday job words ("tester", "developer"), the same search as the web's Career plan.
 * No words: entry-level roles first. At most 30.
 */
export async function mobileTargetRole(memberId: string, query: string) {
  const studentId = await ensureStudentForMember(memberId);
  const s = await db.student.findUniqueOrThrow({ where: { id: studentId }, select: { targetRole: { select: { id: true, name: true } } } });
  const current = s.targetRole;
  const options = await roleOptions(current?.id);
  const found = searchRoles(options, query, [], 30);
  return { current, query: query.trim(), roles: found.map((r) => ({ id: r.id, name: r.name, category: r.category, via: r.via ?? null })) };
}

/** Saves (or clears, with roleId null) the target role with the web's own code (active-role check, audit row and all). */
export async function mobileSaveTargetRole(memberId: string, body: unknown, meta: Meta) {
  const v = parseOrThrow(z.object({ roleId: z.string().uuid("Choose a role from the list").nullable() }).strict(), body);
  await setTargetRole(await ensureStudentForMember(memberId), v.roleId, `student:${memberId}`, meta);
}
