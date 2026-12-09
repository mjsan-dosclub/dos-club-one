import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { profileComplete } from "@/lib/validation/member";
import { readCookie } from "@/server/auth/session";
import { clientIp, errorResponse, json, sameOrigin, type HttpError } from "@/server/http";
import { MEMBER_SESSION_COOKIE, resolveMemberSession } from "@/server/identity/session";
import { ensureStudentForMember } from "@/server/member-student";

// The Skills area (profile, career plan, internships) uses the One sign-in (DC-072). The old student password, authenticator
// and session code was removed (owner, DC-072 decision 4). A One student session can never call admin APIs: different cookie.

export type StudentPrincipal = { userId: string; studentId: string; fullName: string; email: string };
export type StudentCtx = { req: Request; student: StudentPrincipal; ip: string; userAgent: string | null };

/** The Skills student for a signed-in One member: registered, profile complete, and a linked Student record (created once). */
async function memberPrincipal(token: string | undefined | null): Promise<StudentPrincipal | null> {
  const me = await resolveMemberSession(token);
  if (!me) return null;
  const m = await db.member.findUnique({ where: { id: me.memberId }, select: { registeredAt: true, mobile: true, college: true, courseStartYear: true, passOutYear: true, degreeId: true, departmentId: true } });
  if (!m || !profileComplete(m)) return null;
  const studentId = await ensureStudentForMember(me.memberId);
  const st = await db.student.findUnique({ where: { id: studentId }, select: { fullName: true, email: true, deletedAt: true } });
  if (!st || st.deletedAt) return null;
  return { userId: me.memberId, studentId, fullName: st.fullName, email: st.email };
}

/** Guard for student APIs: One member session + same origin. */
export function withStudent<P = Record<string, string>>(handler: (ctx: StudentCtx, params: P) => Promise<Response>) {
  return async (req: Request, routeCtx?: { params?: Promise<P> }): Promise<Response> => {
    try {
      const principal = await memberPrincipal(readCookie(req.headers.get("cookie"), MEMBER_SESSION_COOKIE));
      if (!principal) return json({ error: "Not signed in" }, { status: 401 });
      if (req.method !== "GET" && !sameOrigin(req)) return json({ error: "Request origin not allowed" }, { status: 403 });
      const params = (routeCtx?.params ? await routeCtx.params : {}) as P;
      return await handler({ req, student: principal, ip: clientIp(req), userAgent: req.headers.get("user-agent") }, params);
    } catch (err) {
      return errorResponse(err as HttpError);
    }
  };
}

/** For student pages. */
export async function requireStudentPage(): Promise<StudentPrincipal> {
  const token = (await cookies()).get(MEMBER_SESSION_COOKIE)?.value;
  if (!(await resolveMemberSession(token))) redirect("/sign-in");
  const p = await memberPrincipal(token);
  if (!p) redirect("/sign-in/first-time");
  return p;
}
