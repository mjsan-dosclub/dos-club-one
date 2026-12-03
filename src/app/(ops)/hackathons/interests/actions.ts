"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { addInterest, mergeInterest, renameInterest, resolveScraperTag, setInterestActive } from "@/server/interest-master";

export type MasterState = { error?: string; ok?: string };
async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}
async function run(fn: (me: Awaited<ReturnType<typeof requirePageAdmin>>, m: Awaited<ReturnType<typeof meta>>) => Promise<void>, ok: string): Promise<MasterState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  try { await fn(me, await meta()); } catch (e) { if (e instanceof HttpError) return { error: e.message }; throw e; }
  revalidatePath("/hackathons/interests");
  return { ok };
}
export async function addInterestAction(_: MasterState, fd: FormData) { return run((me, m) => addInterest(me, Object.fromEntries(fd.entries()), m), "Interest added. It appears in the student pickers at once."); }
export async function renameAction(id: string, name: string) { return run((me, m) => renameInterest(me, id, name, m), "Renamed everywhere."); }
export async function activeAction(id: string, active: boolean) { return run((me, m) => setInterestActive(me, id, active, m), active ? "Interest shown." : "Interest hidden. People who follow it keep it."); }
export async function mergeAction(id: string, into: string) { return run((me, m) => mergeInterest(me, id, into, m), "Merged. Followers moved."); }
export async function tagAction(id: string, action: "map" | "add" | "ignore", interestId?: string) { return run((me, m) => resolveScraperTag(me, id, action, interestId, m), "Tag handled."); }
