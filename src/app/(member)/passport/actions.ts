"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { HttpError } from "@/server/http";
import { MEMBER_SESSION_COOKIE, resolveMemberSession } from "@/server/identity/session";
import { savePassportChoices } from "@/server/passport";

export type ChoicesState = { ok?: boolean; error?: string };

/** Only the contact details can be switched on (email, mobile). LinkedIn and GitHub are always shown. */
export async function saveChoicesAction(_p: ChoicesState, fd: FormData): Promise<ChoicesState> {
  const me = await resolveMemberSession((await cookies()).get(MEMBER_SESSION_COOKIE)?.value);
  if (!me) redirect("/sign-in");
  try {
    await savePassportChoices(me.memberId, { showEmail: fd.get("showEmail") === "on", showMobile: fd.get("showMobile") === "on" });
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
  revalidatePath("/passport");
  return { ok: true };
}
