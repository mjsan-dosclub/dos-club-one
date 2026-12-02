"use server";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/server/member-auth";
import { dismissNudge } from "@/server/nudges";

/** Dismiss one of your own nudges (the server checks the owner). */
export async function dismissNudgeAction(formData: FormData): Promise<void> {
  const me = await requireMember();
  const id = String(formData.get("id") ?? "");
  if (id.length > 0 && id.length <= 64) await dismissNudge(me.memberId, id).catch(() => undefined);
  revalidatePath("/home");
  revalidatePath("/student");
}
