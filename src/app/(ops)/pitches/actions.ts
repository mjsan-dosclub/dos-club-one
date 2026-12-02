"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { deletePitchPermanently, emptyTrash, processThankYous, queueThankYou, restorePitch, setPitchStatus, trashPitch } from "@/server/pitches";

export type PitchState = { error?: string; ok?: string };

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}
async function run(fn: (me: Awaited<ReturnType<typeof requirePageAdmin>>, m: Awaited<ReturnType<typeof meta>>) => Promise<string>): Promise<PitchState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  try {
    const ok = await fn(me, await meta());
    revalidatePath("/pitches", "layout");
    return { ok };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
}

export const statusAction = async (id: number, _p: PitchState, fd: FormData): Promise<PitchState> => run(async (me, m) => { await setPitchStatus(me, id, fd.get("status"), m); return "Status saved."; });

export const queueThankYouAction = async (id: number): Promise<PitchState> => run(async (me, m) => {
  await queueThankYou(me, id, m);
  // Send at once; if the provider is slow or down the email stays queued or Unknown and the page shows why.
  await processThankYous(1).catch(() => ({ sent: 0 }));
  return "Thank-you email queued.";
});

export async function trashAction(id: number): Promise<PitchState> {
  const r = await run(async (me, m) => { await trashPitch(me, id, m); return ""; });
  if (r.error) return r;
  redirect("/pitches?moved=1");
}
export async function restoreAction(id: number): Promise<PitchState> {
  const r = await run(async (me, m) => { await restorePitch(me, id, m); return ""; });
  if (r.error) return r;
  redirect("/pitches?status=all&restored=1");
}
export async function deleteForeverAction(id: number, _p: PitchState, fd: FormData): Promise<PitchState> {
  const r = await run(async (me, m) => { await deletePitchPermanently(me, id, fd.get("confirmation"), m); return ""; });
  if (r.error) return r;
  redirect("/pitches/trash?deleted=1");
}
export async function emptyTrashAction(ids: number[], _p: PitchState, fd: FormData): Promise<PitchState> {
  const r = await run(async (me, m) => { const { deleted } = await emptyTrash(me, fd.get("confirmation"), ids, m); return `${deleted} enquiries permanently deleted.`; });
  return r;
}
