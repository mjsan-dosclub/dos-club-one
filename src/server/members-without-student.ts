import "server-only";
import { db } from "@/lib/db";
import { liveMember, todayInIndia } from "@/lib/chapter";
import { profileComplete } from "@/lib/validation/member";

export type MemberWithoutStudent = { id: string; email: string; name: string; chapter: string; reason: string; joinedOn: string; reminderDue: boolean };

/** DC-241: live members (the ones Chapters counts) that have no Student record yet, so the admin can see why the Students list is shorter. */
export async function membersWithoutStudent(): Promise<MemberWithoutStudent[]> {
  const ms = await db.member.findMany({ where: { ...liveMember(todayInIndia()), studentId: null }, include: { chapter: { select: { name: true } } }, orderBy: [{ email: "asc" }] });
  return ms.map((m) => ({
    id: m.id, email: m.email, name: m.name, chapter: m.chapter?.name ?? "DOS Club common chapter",
    reason: !m.registeredAt ? "Not registered yet" : !profileComplete(m) ? "Details missing" : "Mobile number already used by another student",
    joinedOn: m.createdAt.toISOString().slice(0, 10),
    reminderDue: m.status === "ACTIVE" && !profileComplete(m), // the Send reminder button reaches these
  }));
}
