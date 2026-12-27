"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { HttpError } from "@/server/http";
import { deleteMember } from "@/server/member-delete";
import { requirePageAdmin } from "@/server/page-auth";

export async function deleteMemberAction(memberId: string, confirm: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const h = await headers();
  try {
    await deleteMember(memberId, { confirm }, me, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") });
    revalidatePath(`/members/${memberId}`); revalidatePath("/students", "layout");
    return { ok: true };
  } catch (e) {
    if (e instanceof HttpError) return { ok: false, error: e.message };
    console.error("member delete failed", e instanceof Error ? e.name : "unknown");
    return { ok: false, error: "The member could not be deleted. Nothing was changed. Try again." };
  }
}
