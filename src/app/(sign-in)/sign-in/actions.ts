"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { INVITE_COOKIE, memberCookieOptions, signIn } from "@/server/identity/auth";
import { endMemberSession, MEMBER_SESSION_COOKIE } from "@/server/identity/session";
import { SIGN_IN_PATHS } from "@/server/identity/callback";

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
