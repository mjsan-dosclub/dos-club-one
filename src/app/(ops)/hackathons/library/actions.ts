"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { removeLibraryFile, setLibraryUse } from "@/server/library";

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}

export async function toggleUseAction(key: string, enabled: boolean): Promise<{ error?: string }> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  try {
    await setLibraryUse(me, key, enabled, await meta());
  } catch (e) {
    if (e instanceof HttpError) return { error: e.message };
    throw e;
  }
  revalidatePath("/hackathons/library");
  return {};
}

export async function removeFileAction(id: string): Promise<{ error?: string }> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  try {
    await removeLibraryFile(me, id, await meta());
  } catch (e) {
    if (e instanceof HttpError) return { error: e.message };
    throw e;
  }
  revalidatePath("/hackathons/library");
  return {};
}
