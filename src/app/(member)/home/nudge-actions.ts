"use server";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/server/member-auth";
import { dismissAllNudges, dismissNudge } from "@/server/nudges";

/** Dismiss one of your own nudges (the server checks the owner). */
export async function dismissNudgeAction(formData: FormData): Promise<void> {
  const me = await requireMember();
  const id = String(formData.get("id") ?? "");
  if (id.length > 0 && id.length <= 64) await dismissNudge(me.memberId, id).catch(() => undefined);
  revalidatePath("/", "layout");
}

/** Clear every open nudge of the signed-in student. */
export async function clearAllNudgesAction(): Promise<void> {
  const me = await requireMember();
  await dismissAllNudges(me.memberId).catch(() => undefined);
  revalidatePath("/", "layout");
}
