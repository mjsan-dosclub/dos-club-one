import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { randomToken, sha256Hex } from "@/server/auth/crypto";
import { ABSOLUTE_MS, IDLE_MS, PRE_MFA_MS, readCookie } from "@/server/auth/session";
import { clientIp, errorResponse, HttpError, json, sameOrigin } from "@/server/http";
import { ensureStudentForMember } from "@/server/member-student";
import { profileComplete } from "@/lib/validation/member";
import { MEMBER_SESSION_COOKIE, resolveMemberSession } from "@/server/identity/session";

// Student sessions: separate cookie + table from admins, so a student session can never call admin APIs.
export const STUDENT_COOKIE = "dos_student_session";

export type StudentPrincipal = { userId: string; studentId: string; fullName: string; email: string; totpEnabled: boolean; mustChangePassword: boolean };

export async function createStudentSession(userId: string, mfaPassed: boolean, meta: { ip?: string | null; userAgent?: string | null } = {}) {
  const token = randomToken();
  const now = new Date();
  await db.studentSession.create({
    data: { id: sha256Hex(token), studentUserId: userId, mfaPassed, lastSeenAt: now, expiresAt: new Date(now.getTime() + (mfaPassed ? ABSOLUTE_MS : PRE_MFA_MS)), ip: meta.ip ?? null, userAgent: meta.userAgent?.slice(0, 300) ?? null },
  });
  return token;
}

export async function resolveStudentSession(token: string | undefined | null, now = new Date()) {
  if (!token || token.length > 200) return null;
  const id = sha256Hex(token);
  const s = await db.studentSession.findUnique({ where: { id }, include: { user: { include: { student: { select: { id: true, fullName: true, email: true, deletedAt: true } } } } } });
  if (!s) return null;
  if (s.expiresAt <= now || now.getTime() - s.lastSeenAt.getTime() > IDLE_MS || s.user.student.deletedAt) {
    await db.studentSession.deleteMany({ where: { id } });
    return null;
  }
  if (now.getTime() - s.lastSeenAt.getTime() > 60_000) await db.studentSession.update({ where: { id }, data: { lastSeenAt: now } });
  const principal: StudentPrincipal = { userId: s.user.id, studentId: s.user.student.id, fullName: s.user.student.fullName, email: s.user.student.email, totpEnabled: s.user.totpEnabled, mustChangePassword: s.user.mustChangePassword };
  return { mfaPassed: s.mfaPassed, principal };
}

export async function destroyStudentSession(token: string | undefined | null) {
  if (token) await db.studentSession.deleteMany({ where: { id: sha256Hex(token) } });
}

export function studentCookie(token: string, maxAgeMs = ABSOLUTE_MS) {
  return `${STUDENT_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${Math.floor(maxAgeMs / 1000)}`;
}
export function clearStudentCookie() {
  return `${STUDENT_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}
export type StudentCtx = { req: Request; student: StudentPrincipal; ip: string; userAgent: string | null };

/** Guard for student APIs: student session + MFA + same origin. While a one-time password is in use, only the
 *  "set new password" endpoint is allowed (PH2-7). */
export function withStudent<P = Record<string, string>>(handler: (ctx: StudentCtx, params: P) => Promise<Response>, opts: { allowMustChange?: boolean } = {}) {
  return async (req: Request, routeCtx?: { params?: Promise<P> }): Promise<Response> => {
    try {
      const principal = (await memberPrincipal(readCookie(req.headers.get("cookie"), MEMBER_SESSION_COOKIE))) ?? (await legacyPrincipal(req, opts));
      if (!principal) return json({ error: "Not signed in" }, { status: 401 });
      if (req.method !== "GET" && !sameOrigin(req)) return json({ error: "Request origin not allowed" }, { status: 403 });
      const params = (routeCtx?.params ? await routeCtx.params : {}) as P;
      return await handler({ req, student: principal, ip: clientIp(req), userAgent: req.headers.get("user-agent") }, params);
    } catch (err) {
      return errorResponse(err as HttpError);
    }
  };
}

/** Old student password sessions still work on the API until the owner approves removing them (DC-072, decision 4). */
async function legacyPrincipal(req: Request, opts: { allowMustChange?: boolean }): Promise<StudentPrincipal | null> {
  const s = await resolveStudentSession(readCookie(req.headers.get("cookie"), STUDENT_COOKIE));
  if (!s || !s.mfaPassed) return null;
  if (s.principal.mustChangePassword && !opts.allowMustChange) throw new HttpError(403, "Set a new password first");
  return s.principal;
}

/** The Skills student for a signed-in One member (DC-072): registered, profile complete, and a linked Student record (created once). */
async function memberPrincipal(token: string | undefined | null): Promise<StudentPrincipal | null> {
  const me = await resolveMemberSession(token);
  if (!me) return null;
  const m = await db.member.findUnique({ where: { id: me.memberId }, select: { registeredAt: true, courseStartYear: true, passOutYear: true, degreeId: true, departmentId: true } });
  if (!m || !profileComplete(m)) return null;
  const studentId = await ensureStudentForMember(me.memberId);
  const st = await db.student.findUnique({ where: { id: studentId }, select: { fullName: true, email: true, deletedAt: true } });
  if (!st || st.deletedAt) return null;
  return { userId: me.memberId, studentId, fullName: st.fullName, email: st.email, totpEnabled: false, mustChangePassword: false };
}

/** For student pages. */
export async function requireStudentPage(_opts: { allowMustChange?: boolean } = {}): Promise<StudentPrincipal> {
  void _opts; // kept so the old change-password page still compiles
  const token = (await cookies()).get(MEMBER_SESSION_COOKIE)?.value;
  const me = await resolveMemberSession(token);
  if (!me) redirect("/sign-in");
  const p = await memberPrincipal(token);
  if (!p) redirect("/sign-in/first-time");
  return p;
}

export async function studentSignInState() {
  const s = await resolveStudentSession((await cookies()).get(STUDENT_COOKIE)?.value);
  if (!s) return "anonymous" as const;
  if (s.mfaPassed) return "signed_in" as const;
  return s.principal.totpEnabled ? ("needs_totp" as const) : ("needs_enrol" as const);
}
