"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { profileComplete } from "@/lib/validation/member";
import { INVITE_COOKIE, memberCookieOptions, signIn } from "@/server/identity/auth";
import { SIGN_IN_PATHS } from "@/server/identity/callback";
import { decodeFlash, FLASH_COOKIE } from "@/server/identity/flash";
import { requestStartReminder } from "@/server/chapter-reminder";
import { completeProfileYears, registerMember } from "@/server/identity/register";
import { completeTakeover, endMemberSession, MEMBER_SESSION_COOKIE, MEMBER_SESSION_MS, readTakeoverTicket, resolveMemberSession, TAKEOVER_COOKIE } from "@/server/identity/session";

const PROVIDERS = new Set(["google", "microsoft-entra-id", "github"]);

export async function startSignIn(formData: FormData) {
  const provider = String(formData.get("provider") ?? "");
  if (!PROVIDERS.has(provider)) redirect(SIGN_IN_PATHS.home);
  const invite = String(formData.get("invite") ?? "");
  const jar = await cookies();
  if (invite && invite.length <= 200) jar.set(INVITE_COOKIE, invite, { ...memberCookieOptions, maxAge: 15 * 60 });
  await signIn(provider, { redirectTo: SIGN_IN_PATHS.home });
}

export async function signOutMember() {
  const jar = await cookies();
  await endMemberSession(jar.get(MEMBER_SESSION_COOKIE)?.value);
  jar.delete(MEMBER_SESSION_COOKIE);
  redirect(SIGN_IN_PATHS.home);
}

/** "Sign in again" on the signed-out-elsewhere card: drops the dead cookie so the normal sign-in shows. */
export async function signInAgain() {
  (await cookies()).delete(MEMBER_SESSION_COOKIE);
  redirect(SIGN_IN_PATHS.home);
}

/** "Continue here": the ticket proves this browser just signed in as that member; the other device is signed out. */
export async function continueHere() {
  const jar = await cookies();
  const memberId = readTakeoverTicket(jar.get(TAKEOVER_COOKIE)?.value);
  jar.delete(TAKEOVER_COOKIE);
  if (!memberId) redirect(SIGN_IN_PATHS.home);
  const h = await headers();
  const token = await completeTakeover(memberId, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null, userAgent: h.get("user-agent") });
  if (!token) redirect(SIGN_IN_PATHS.blocked);
  jar.set(MEMBER_SESSION_COOKIE, token, { ...memberCookieOptions, maxAge: Math.floor(MEMBER_SESSION_MS / 1000) });
  const mem = await db.member.findUnique({ where: { id: memberId }, select: { registeredAt: true, mobile: true, college: true, courseStartYear: true, passOutYear: true, degreeId: true, departmentId: true } });
  const registered = !!mem && profileComplete(mem);
  redirect(registered ? SIGN_IN_PATHS.home : SIGN_IN_PATHS.firstTime);
}

export async function cancelTakeover() {
  (await cookies()).delete(TAKEOVER_COOKIE);
  redirect(SIGN_IN_PATHS.home);
}

export type RegisterState = { errors?: Record<string, string>; values?: Record<string, string | boolean> };

const yearNumber = (v: string) => (/^\d{4}$/.test(v) ? Number(v) : NaN);

/** For a registered student who still has no years (DC-069): only the two mandatory fields. */
export async function submitProfileYears(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const me = await resolveMemberSession((await cookies()).get(MEMBER_SESSION_COOKIE)?.value);
  if (!me) redirect(SIGN_IN_PATHS.home);
  const values = { courseStartYear: String(formData.get("courseStartYear") ?? "").trim(), passOutYear: String(formData.get("passOutYear") ?? "").trim(), mobile: String(formData.get("mobile") ?? "").trim(), college: String(formData.get("college") ?? ""), degreeId: String(formData.get("degreeId") ?? ""), departmentId: String(formData.get("departmentId") ?? "") };
  const r = await completeProfileYears(me.memberId, { mobile: values.mobile, college: values.college, courseStartYear: yearNumber(values.courseStartYear), passOutYear: yearNumber(values.passOutYear), degreeId: values.degreeId, departmentId: values.departmentId });
  if (!r.ok) return { errors: r.errors, values };
  redirect(SIGN_IN_PATHS.home);
}

/** One-time registration. The member comes from the session cookie, never from the form. */
export async function submitRegistration(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const me = await resolveMemberSession((await cookies()).get(MEMBER_SESSION_COOKIE)?.value);
  if (!me) redirect(SIGN_IN_PATHS.home);
  const values = {
    fullName: String(formData.get("fullName") ?? ""),
    mobile: String(formData.get("mobile") ?? "").trim(),
    yearOfStudy: String(formData.get("yearOfStudy") ?? ""),
    courseStartYear: String(formData.get("courseStartYear") ?? "").trim(),
    passOutYear: String(formData.get("passOutYear") ?? "").trim(),
    degreeId: String(formData.get("degreeId") ?? ""),
    departmentId: String(formData.get("departmentId") ?? ""),
    college: String(formData.get("college") ?? ""),
    whatsappOptIn: formData.get("whatsappOptIn") === "on",
    consent: formData.get("consent") === "on",
  };
  const r = await registerMember(me.memberId, { ...values, courseStartYear: yearNumber(values.courseStartYear), passOutYear: yearNumber(values.passOutYear) });
  if (!r.ok) return { errors: r.errors, values };
  redirect(SIGN_IN_PATHS.home);
}

export type ReminderState = { done?: boolean; error?: string };

/** "Remind me by email" on the Chapter-not-active card (DC-087). The email comes from the short-lived encrypted note, never from the form. */
export async function remindMe(): Promise<ReminderState> {
  const flash = decodeFlash((await cookies()).get(FLASH_COOKIE)?.value);
  if (flash?.kind !== "chapter_not_started" || !flash.email) return { error: "This page has timed out. Sign in again, then ask for the reminder." };
  await requestStartReminder(flash.email);
  return { done: true };
}
