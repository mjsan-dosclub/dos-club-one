"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { deleteEmailTest, removeSuppression, sendTestEmail } from "@/server/email-suppressions";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";

export async function removeSuppressionAction(id: string): Promise<{ error?: string }> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const h = await headers();
  try {
    await removeSuppression(me, id, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") });
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
  revalidatePath("/platform/email-suppressions");
  return {};
}

export async function deleteTestAction(id: string): Promise<{ error?: string }> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const h = await headers();
  try {
    await deleteEmailTest(me, id, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") });
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
  revalidatePath("/platform/email-suppressions");
  return {};
}

export type TestState = { ok?: boolean; error?: string };

export async function sendTestAction(_prev: TestState, formData: FormData): Promise<TestState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  try {
    await sendTestEmail(me, formData.get("to"));
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
  revalidatePath("/platform/email-suppressions");
  return { ok: true };
}
