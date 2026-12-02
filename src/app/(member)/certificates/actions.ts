"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { confirmCertificateName } from "@/server/certificates";
import { HttpError } from "@/server/http";
import { MEMBER_SESSION_COOKIE, resolveMemberSession } from "@/server/identity/session";

export type NameState = { error?: string; value?: string };

/** The student confirms the name printed on their certificates. Once only; afterwards a Super Admin changes it. */
export async function confirmNameAction(_p: NameState, fd: FormData): Promise<NameState> {
  const me = await resolveMemberSession((await cookies()).get(MEMBER_SESSION_COOKIE)?.value);
  if (!me) redirect("/sign-in");
  const value = String(fd.get("name") ?? "");
  try {
    await confirmCertificateName(me.memberId, value);
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage, value };
    throw e;
  }
  redirect("/certificates?notice=named");
}
