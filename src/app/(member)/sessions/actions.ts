"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { HttpError } from "@/server/http";
import { MEMBER_SESSION_COOKIE, resolveMemberSession } from "@/server/identity/session";
import { registerForSession } from "@/server/student-sessions";

/** One tap on Register (DC-053 A). Re-checks the student on the server; the page's own state is never trusted. */
export async function registerAction(formData: FormData) {
  const me = await resolveMemberSession((await cookies()).get(MEMBER_SESSION_COOKIE)?.value);
  if (!me) redirect("/sign-in");
  const id = Number(formData.get("episode"));
  const back = formData.get("back") === "home" ? "/home" : `/sessions/${id}`;
  if (!Number.isInteger(id) || id < 1) redirect("/sessions");
  try {
    await registerForSession(me.memberId, id);
  } catch (e) {
    if (e instanceof HttpError) redirect(`${back}?notice=${e.status === 409 ? "closed" : "missing"}`);
    throw e;
  }
  redirect(`${back}?notice=registered`);
}
