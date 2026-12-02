"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { deleteTip, saveTip } from "@/server/tips";

export type TipState = { error?: string; ok?: string };

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}

export async function saveTipAction(id: number | null, _p: TipState, fd: FormData): Promise<TipState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  try {
    await saveTip(me, id, {
      text: fd.get("text") ?? "", episode_id: fd.get("episode_id") ?? "", speaker_id: fd.get("speaker_id") ?? "", domain: fd.get("domain") ?? "",
      is_tip_of_week: fd.get("is_tip_of_week") === "on", published: fd.get("published") === "on",
    }, await meta());
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
  revalidatePath("/tips");
  redirect(`/tips?saved=${id === null ? "created" : "updated"}`);
}

export async function deleteTipAction(id: number, _p: TipState, fd: FormData): Promise<TipState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  if (String(fd.get("confirmation") ?? "").trim() !== "DELETE") return { error: "Type DELETE to confirm." };
  try {
    await deleteTip(me, id, await meta());
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
  revalidatePath("/tips");
  redirect("/tips?saved=deleted");
}
