"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { restoreChapter } from "@/server/chapters";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";

export async function restoreAction(id: string): Promise<{ error?: string }> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const h = await headers();
  try {
    await restoreChapter(id, me, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") });
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
  revalidatePath("/chapters/deleted");
  revalidatePath("/chapters");
  return {};
}
