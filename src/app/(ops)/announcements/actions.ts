"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { audienceCount, createAnnouncement, type AnnouncementType } from "@/server/announcements";

export type AnnounceState = { error?: string; ok?: string; errors?: Record<string, string> };

export async function sendAnnouncementAction(_p: AnnounceState, fd: FormData): Promise<AnnounceState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const h = await headers();
  try {
    const r = await createAnnouncement(me, Object.fromEntries(fd), { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") });
    revalidatePath("/announcements");
    return { ok: r.delivered === null ? "Announcement scheduled." : `Announcement sent to ${r.delivered} ${r.delivered === 1 ? "student" : "students"}.` };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
}

/** "Who gets it (N)": how many students the choice reaches. */
export async function audienceAction(type: string, subjectId: string): Promise<number> {
  await requirePageAdmin(["SUPER_ADMIN"]);
  if ((type !== "NEW_ROLE" && type !== "NEW_SKILL") || !subjectId || subjectId.length > 100) return 0;
  return audienceCount(type as AnnouncementType, subjectId);
}
