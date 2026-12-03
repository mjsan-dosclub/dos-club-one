"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { bulkImportHackathons, changeHackathon, checkBulkHackathons, createHackathon, type BulkCheck, type BulkResult } from "@/server/hackathons";

export type HackState = { error?: string };

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}
/** The form's fields as one object; rewards come as three parallel lists. */
function formInput(fd: FormData) {
  const kinds = fd.getAll("reward_kind").map(String), labels = fd.getAll("reward_label").map(String), details = fd.getAll("reward_details").map(String);
  const rewards = labels.map((label, i) => ({ kind: kinds[i], label, details: details[i] })).filter((r) => r.label.trim() !== "" || (r.details ?? "").trim() !== "");
  const o = Object.fromEntries([...fd.entries()].filter(([k]) => !k.startsWith("reward_"))) as Record<string, unknown>;
  return { ...o, rewards };
}
function problems(e: unknown): HackState {
  if (e instanceof HttpError) return { error: e.publicMessage };
  throw e;
}

/** One action for every button on the form: add (to the review queue), save corrections, approve and publish, hide, send back to review. */
export async function hackathonAction(_p: HackState, fd: FormData): Promise<HackState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const intent = String(fd.get("intent") ?? "");
  const id = String(fd.get("id") ?? "");
  try {
    if (intent === "create") await createHackathon(me, formInput(fd), await meta());
    else if (["save", "approve", "hide", "review"].includes(intent)) await changeHackathon(me, id, intent as "save", formInput(fd), await meta());
    else return { error: "Unknown action." };
  } catch (e) {
    return problems(e);
  }
  revalidatePath("/hackathons", "layout");
  redirect(intent === "create" ? "/hackathons/events?tab=review&saved=created" : intent === "approve" ? "/hackathons/events?saved=approved" : intent === "hide" ? "/hackathons/events?tab=hidden&saved=hidden" : intent === "review" ? "/hackathons/events?tab=review&saved=review" : fd.get("back") === "queue" ? `/hackathons/events?tab=review&id=${id}&saved=corrections` : `/hackathons/events/${id}?saved=saved`);
}

export type BulkCheckState = { check?: BulkCheck; error?: string };
export type BulkImportState = { result?: BulkResult; error?: string };
const bulkFile = async (fd: FormData) => {
  const f = fd.get("file");
  if (!(f instanceof File) || f.size === 0) return null;
  return { name: f.name, type: f.type, bytes: new Uint8Array(await f.arrayBuffer()) };
};
/** Step 2 (canvas 80): reads and checks every row. Saves nothing. */
export async function checkBulkAction(fd: FormData): Promise<BulkCheckState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const file = await bulkFile(fd);
  if (!file) return { error: "Choose a CSV file." };
  return { check: await checkBulkHackathons(me, file) };
}
/** Step 3 (canvas 81): imports the Ready rows again from the same file (checked once more on the server) and reports every row. */
export async function importBulkAction(fd: FormData): Promise<BulkImportState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const file = await bulkFile(fd);
  if (!file) return { error: "Choose a CSV file." };
  try {
    const result = await bulkImportHackathons(me, file, await meta());
    if (result.created) revalidatePath("/hackathons", "layout");
    return { result };
  } catch {
    return { error: "The import did not complete" };
  }
}
