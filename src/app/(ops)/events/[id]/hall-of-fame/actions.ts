"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { deleteAward, saveAward } from "@/server/hall-of-fame";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";

export type AwardState = { error?: string; ok?: string };

async function run(fn: (me: Awaited<ReturnType<typeof requirePageAdmin>>, m: { ip?: string; userAgent?: string | null }) => Promise<string>): Promise<AwardState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const h = await headers();
  try {
    const ok = await fn(me, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") });
    revalidatePath("/events", "layout");
    return { ok };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    if (e instanceof z.ZodError) return { error: e.issues[0]?.message ?? "Check the details and try again." };
    throw e;
  }
}

export async function saveAwardAction(episodeId: number, award: string, _p: AwardState, fd: FormData): Promise<AwardState> {
  return run(async (me, m) => {
    const consent = fd.get("consent_confirmed") === "on";
    const published = consent && fd.get("is_published") === "on";
    await saveAward(episodeId, award, {
      registration_id: String(fd.get("registration_id") ?? "") || null, display_name: String(fd.get("display_name") ?? ""), college: String(fd.get("college") ?? ""), stat: String(fd.get("stat") ?? ""),
      consent_confirmed: consent, is_published: published,
      // The picture is sent only when changed; not sent keeps the saved one.
      ...(fd.has("photo_url") ? { photo_url: String(fd.get("photo_url") ?? "") } : {}),
    }, me, m);
    return published ? "Saved. It shows on the website." : "Saved. Not shown on the website yet.";
  });
}

export async function deleteAwardAction(episodeId: number, award: string): Promise<AwardState> {
  return run(async (me, m) => { await deleteAward(episodeId, award, me, m); return "Removed."; });
}
