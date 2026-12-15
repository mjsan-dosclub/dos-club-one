"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { giveBadge, removeBadge } from "@/server/badges";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";

// Super Admin gives or removes a hand-given badge; an Admin only Hackathon Participant (DC-259, DC-261). The session is re-checked here; the server function checks the role per badge.
export type BadgeRes = { ok: true } | { ok: false; error: string };
async function run(kind: "give" | "remove", memberId: string, badgeKey: string, reason: string): Promise<BadgeRes> {
  const me = await requirePageAdmin(["SUPER_ADMIN", "ADMIN"]);
  const h = await headers();
  try {
    const meta = { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
    await (kind === "give" ? giveBadge : removeBadge)(me, memberId, badgeKey, reason, meta);
    revalidatePath(`/members/${memberId}`); revalidatePath("/students", "layout");
    return { ok: true };
  } catch (e) {
    if (e instanceof HttpError) return { ok: false, error: e.message };
    console.error("badge change failed", e instanceof Error ? e.message : e);
    return { ok: false, error: "Badges are not available right now. Try again later." };
  }
}
export async function giveBadgeAction(memberId: string, badgeKey: string, reason: string) { return run("give", memberId, badgeKey, reason); }
export async function removeBadgeAction(memberId: string, badgeKey: string, reason: string) { return run("remove", memberId, badgeKey, reason); }
