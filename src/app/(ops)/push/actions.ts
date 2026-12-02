"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { deleteAllHistory, deleteHistory, sendManualPush } from "@/server/push";

export type PushState = { error?: string; ok?: string };

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}
async function run(fn: (me: Awaited<ReturnType<typeof requirePageAdmin>>, m: Awaited<ReturnType<typeof meta>>) => Promise<string>): Promise<PushState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  try {
    const ok = await fn(me, await meta());
    revalidatePath("/push");
    return { ok };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
}

export async function sendPushAction(_p: PushState, fd: FormData): Promise<PushState> {
  return run(async (me, m) => {
    const r = await sendManualPush(me, { title: fd.get("title") ?? "", body: fd.get("body") ?? "", url: fd.get("url") ?? "" }, m);
    // Outside the live site only the test list is reached, so say how many browsers got it.
    return r.reached === r.subscribers ? "Notification sent." : `Notification sent to ${r.reached} of ${r.subscribers} browsers (outside the live site only the test list receives pushes).`;
  });
}

export async function deleteSelectedAction(_p: PushState, fd: FormData): Promise<PushState> {
  return run(async (me, m) => {
    const { deleted } = await deleteHistory(me, fd.getAll("ids").map((v) => Number(v)), m);
    return `${deleted} ${deleted === 1 ? "entry" : "entries"} deleted from the history.`;
  });
}

export async function deleteAllAction(_p: PushState, fd: FormData): Promise<PushState> {
  return run(async (me, m) => {
    const { deleted } = await deleteAllHistory(me, fd.get("confirmation"), m);
    return `${deleted} ${deleted === 1 ? "entry" : "entries"} deleted from the history.`;
  });
}
