"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { decideReport } from "@/server/member-reports";

export type DecisionState = { error?: string };
export async function decideAction(_: DecisionState, fd: FormData): Promise<DecisionState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const h = await headers();
  const decision = String(fd.get("decision") ?? "");
  try {
    await decideReport(me, String(fd.get("id") ?? ""), { decision, note: fd.get("note") }, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") });
  } catch (e) {
    if (e instanceof HttpError) return { error: e.message };
    throw e;
  }
  revalidatePath("/hackathons/reports");
  // The page shows the "Action saved" card from this query value (board 75), then the report reads as resolved.
  redirect(`/hackathons/reports?${new URLSearchParams({ id: String(fd.get("id")), saved: decision.toLowerCase() })}`);
}
