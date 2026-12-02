"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { addDomain, saveClubStats, updateDomain } from "@/server/site-settings";

export type SettingsState = { error?: string; ok?: string };

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}
const run = async (path: string, fn: () => Promise<string>): Promise<SettingsState> => {
  try {
    const ok = await fn();
    revalidatePath(path);
    return { ok };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
};

export async function saveStatsAction(_p: SettingsState, fd: FormData): Promise<SettingsState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const values = fd.getAll("value").map(String);
  const labels = fd.getAll("label").map(String);
  return run("/site-settings", async () => {
    await saveClubStats(me, values.map((value, i) => ({ value, label: labels[i] ?? "" })), await meta());
    return "Club numbers saved. The website shows them within a minute.";
  });
}

export async function addDomainAction(_p: SettingsState, fd: FormData): Promise<SettingsState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  return run("/site-settings/domains", async () => {
    const d = await addDomain(me, fd.get("label"), await meta());
    return `${d.label} added.`;
  });
}

export async function updateDomainAction(key: string, _p: SettingsState, fd: FormData): Promise<SettingsState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  return run("/site-settings/domains", async () => {
    const label = String(fd.get("label") ?? "");
    await updateDomain(me, key, { label, is_active: fd.get("is_active") === "on" }, await meta());
    return `${label.trim()} saved.`;
  });
}
