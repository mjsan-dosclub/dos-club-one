"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { decideClaim } from "@/server/renewal-review";

export type ReviewState = { error?: string };

export async function decideClaimAction(id: string, _p: ReviewState, fd: FormData): Promise<ReviewState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const h = await headers();
  try {
    await decideClaim(me, id, { decision: fd.get("decision"), reason: fd.get("reason") ?? "" }, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") });
    revalidatePath("/renewal-reviews");
    return {}; // the page refreshes: the claim leaves the Pending list and the next one opens
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
}
