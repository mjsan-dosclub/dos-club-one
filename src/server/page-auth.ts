import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@/generated/prisma/enums";
import { homeFor } from "@/lib/super-admin-allowlist";
import { resolveSession, SESSION_COOKIE, type SessionAdmin } from "./auth/session";

/** The admin roles of the original portal pages. College admins (M2) have their own pages and never reach these. */
export type PortalAdmin = Omit<SessionAdmin, "role"> & { role: Exclude<Role, "COLLEGE_ADMIN"> };

/** For server-rendered pages. Pages only *display*; every mutation is re-authorised in the API (withAuth). */
export async function requirePageAdmin(roles?: Role[]): Promise<PortalAdmin> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const s = await resolveSession(token);
  if (!s) redirect("/login");
  if (!s.mfaPassed) redirect(s.admin.totpEnabled ? "/login/totp" : "/enrol-2fa");
  if (s.admin.role === "COLLEGE_ADMIN") redirect("/college/seats"); // DC-015: a college admin only ever sees /college/*
  if (roles && !roles.includes(s.admin.role)) redirect("/?denied=1");
  return s.admin as PortalAdmin;
}

/** For the login/enrol pages: who (if anyone) is mid-sign-in. */
export async function currentSignInState() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const s = await resolveSession(token);
  if (!s) return { state: "anonymous" as const };
  if (s.mfaPassed) return { state: "signed_in" as const };
  return { state: s.admin.totpEnabled ? ("needs_totp" as const) : ("needs_enrol" as const) };
}

export const canEdit = (a: SessionAdmin) => a.role === "SUPER_ADMIN" || a.role === "ADMIN";
export const canExport = (a: SessionAdmin) => canEdit(a) || (a.role === "VIEWER" && a.canExport);

/** Where a fully signed-in admin belongs (Super Admin: Chapters, College admin: Seats), or null when nobody is signed in. For the sign-in pages. */
export async function signedInHome(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const s = await resolveSession(token);
  return s && s.mfaPassed ? homeFor(s.admin.role) : null;
}

/** For the college admin pages (canvas 20): a fully signed-in College admin, else back to their sign-in. Actions re-check on the server. */
export async function requireCollegeAdmin(): Promise<SessionAdmin> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const s = await resolveSession(token);
  if (!s) redirect("/college/sign-in");
  if (!s.mfaPassed) redirect(s.admin.totpEnabled ? "/login/totp" : "/enrol-2fa");
  if (s.admin.role !== "COLLEGE_ADMIN") redirect(homeFor(s.admin.role));
  return s.admin;
}
