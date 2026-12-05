"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { confirmRenewal, saveKeepChoice } from "@/server/chapter-subscription";
import { HttpError } from "@/server/http";
import { requireCollegeAdmin } from "@/server/page-auth";

export type KeepResult = { ok: true; message: string } | { ok: false; error: string };

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}
function problem(e: unknown): string {
  if (e instanceof HttpError) return e.publicMessage;
  if (e instanceof z.ZodError) return "Check your selection and try again.";
  throw e;
}

/** Both actions re-check the admin and re-scope to their own chapter on the server. */
export async function saveChoiceAction(ids: string[]): Promise<KeepResult> {
  const me = await requireCollegeAdmin();
  try {
    await saveKeepChoice(me, ids, await meta());
  } catch (e) {
    return { ok: false, error: problem(e) };
  }
  revalidatePath("/college/subscription");
  return { ok: true, message: "Your choice is saved." };
}

export async function confirmRenewalAction(ids: string[]): Promise<KeepResult> {
  const me = await requireCollegeAdmin();
  try {
    await confirmRenewal(me, ids, await meta());
  } catch (e) {
    return { ok: false, error: problem(e) };
  }
  revalidatePath("/college", "layout");
  return { ok: true, message: "Renewal confirmed." };
}
