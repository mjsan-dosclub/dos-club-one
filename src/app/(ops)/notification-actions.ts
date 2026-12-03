"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { bellItems, counts, deleteAllRead, deleteNotification, listNotifications, markAllRead, openNotification, removeAdminSubscription, saveAdminSubscription, saveSettings, type NotifRow } from "@/server/admin-notifications";

// Server actions for the Super Admin bell and Notifications page. Each one re-checks the Super Admin session.
export type Res<T = object> = ({ ok: true } & T) | { ok: false; error: string };
async function guard<T>(fn: (me: Awaited<ReturnType<typeof requirePageAdmin>>, m: { ip?: string; userAgent: string | null }) => Promise<T>): Promise<Res<T extends object ? T : object>> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const h = await headers();
  try {
    const out = await fn(me, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") });
    return { ok: true, ...((out ?? {}) as object) } as never;
  } catch (e) {
    if (e instanceof HttpError) return { ok: false, error: e.message };
    throw e;
  }
}

export async function bellAction(tab: string) { return guard(async (me) => ({ page: await bellItems(me, tab), counts: await counts(me) })); }
export async function moreAction(query: Record<string, string | undefined>) { return guard(async (me) => ({ page: await listNotifications(me, query) })); }
export async function openAction(id: string) { return guard(async (me) => ({ href: await openNotification(me, id) })); }
export async function markAllReadAction() { return guard(async (me) => { await markAllRead(me); revalidatePath("/inbox"); }); }
export async function deleteAction(id: string) { return guard(async (me, m) => { await deleteNotification(me, id, m); revalidatePath("/inbox"); }); }
export async function deleteAllReadAction() { return guard(async (me, m) => { const r = await deleteAllRead(me, m); revalidatePath("/inbox"); return r; }); }
export async function saveSettingsAction(raw: { retentionDays: number; pushEnabled: boolean }) { return guard(async (me) => { await saveSettings(me, raw); revalidatePath("/inbox"); }); }
export async function subscribeAction(raw: unknown) { return guard(async (me) => { await saveAdminSubscription(me, raw); }); }
export async function unsubscribeAction(endpoint: string) { return guard(async (me) => { await removeAdminSubscription(me, endpoint); }); }
export type { NotifRow };
