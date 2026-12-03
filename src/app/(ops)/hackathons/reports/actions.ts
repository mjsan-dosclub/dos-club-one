"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { decideReport } from "@/server/member-reports";

export type DecisionState = { error?: string; done?: string };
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
  return { done: decision === "REMOVE" ? "Member removed from matching. They no longer appear in suggestions." : decision === "WARN" ? "Warning recorded." : "Report dismissed." };
}
