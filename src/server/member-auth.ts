import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { profileComplete } from "@/lib/validation/member";
import { MEMBER_SESSION_COOKIE, resolveMemberSession, type ResolvedMemberSession } from "./identity/session";

/** For the student pages: a signed-in, registered student, else back to sign in (which shows the right blocked or signed-out card). Actions re-check. */
export async function requireMember(): Promise<ResolvedMemberSession> {
  const me = await resolveMemberSession((await cookies()).get(MEMBER_SESSION_COOKIE)?.value);
  if (!me) redirect("/sign-in");
  const m = await db.member.findUnique({ where: { id: me.memberId }, select: { registeredAt: true, mobile: true, college: true, courseStartYear: true, passOutYear: true, degreeId: true, departmentId: true } });
  if (!m || !profileComplete(m)) redirect("/sign-in/first-time");
  return me;
}
