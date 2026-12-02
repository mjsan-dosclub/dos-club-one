"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { saveSpeaker, setSpeakerFeatured } from "@/server/speakers";

export type SpeakerState = { error?: string; ok?: string };

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}

export async function saveSpeakerAction(id: number | null, _p: SpeakerState, fd: FormData): Promise<SpeakerState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  try {
    await saveSpeaker(me, id, {
      name: fd.get("name") ?? "", honorific: fd.get("honorific") ?? "", designation: fd.get("designation") ?? "", company: fd.get("company") ?? "", bio: fd.get("bio") ?? "",
      linkedin_url: fd.get("linkedin_url") ?? "", domains: fd.getAll("domains").map(String), is_published: fd.get("is_published") === "on",
      // Only sent when the picture was changed on the form; left out means keep the stored one.
      ...(fd.has("photo_url") ? { photo_url: String(fd.get("photo_url") ?? "") } : {}),
    }, await meta());
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
  revalidatePath("/speakers");
  redirect(`/speakers?saved=${id === null ? "created" : "updated"}`);
}

export async function featureSpeakerAction(id: number, featured: boolean): Promise<SpeakerState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  try {
    await setSpeakerFeatured(me, id, featured, await meta());
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
  revalidatePath("/speakers");
  return { ok: featured ? "Marked as featured." : "Removed from featured." };
}
