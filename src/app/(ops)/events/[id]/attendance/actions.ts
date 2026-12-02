"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { manualMatch, reviewDuplicate, setAdjustment, syncFromZoom } from "@/server/event-attendance";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";

export type AttState = { error?: string; ok?: string };

async function run(fn: (me: Awaited<ReturnType<typeof requirePageAdmin>>, m: { ip?: string; userAgent?: string | null }) => Promise<string>): Promise<AttState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const h = await headers();
  try {
    const ok = await fn(me, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") });
    revalidatePath("/events", "layout");
    return { ok };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
}

export async function adjustAction(episodeId: number, registrationId: number, _p: AttState, fd: FormData): Promise<AttState> {
  return run(async (me, m) => { await setAdjustment(episodeId, registrationId, String(fd.get("status") ?? ""), fd.get("reason"), me, m); return "Attendance correction saved with an audit entry."; });
}

export async function matchAction(episodeId: number, participantId: string, _p: AttState, fd: FormData): Promise<AttState> {
  return run(async (me, m) => { await manualMatch(episodeId, participantId, Number(fd.get("registration_id")), me, m); return "Session linked. Time is combined with this attendee's other sessions."; });
}

export async function duplicateAction(episodeId: number, participantId: string, action: "exclude" | "restore", _p: AttState, fd: FormData): Promise<AttState> {
  return run(async (me, m) => {
    await reviewDuplicate(episodeId, { participantId, targetId: String(fd.get("target_id") ?? "") || undefined, action, reason: fd.get("reason") }, me, m);
    return action === "exclude" ? "Duplicate excluded from totals. The original evidence is kept and this can be undone." : "Record restored for review.";
  });
}

export async function syncZoomAction(episodeId: number, _p: AttState, fd: FormData): Promise<AttState> {
  return run(async (me, m) => {
    const t = Number(fd.get("threshold_minutes"));
    await syncFromZoom(episodeId, { meetingUuid: String(fd.get("meeting_uuid") ?? "").trim() || undefined, threshold: Number.isFinite(t) && t > 0 ? t : undefined }, me, undefined, m);
    return "Zoom attendance synchronized.";
  });
}
