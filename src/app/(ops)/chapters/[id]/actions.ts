"use server";
import { headers } from "next/headers";
import { resetCollegeAdminPassword } from "@/server/chapters";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";

export type ResetState = { error?: string; result?: { adminName: string; adminEmail: string; oneTimePassword: string } };

/** Super Admin issues a new one-time password for the chapter's college admin. Shown once in this response, never stored readable or logged. */
export async function resetAdminPasswordAction(chapterId: string): Promise<ResetState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const h = await headers();
  try {
    return { result: await resetCollegeAdminPassword(chapterId, me, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") }) };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
}
