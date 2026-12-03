"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { setDegreeDepartments } from "@/server/degree-links";

export type LinkState = { error?: string; ok?: string };

export async function saveDegreeLinksAction(_p: LinkState, fd: FormData): Promise<LinkState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const h = await headers();
  try {
    const r = await setDegreeDepartments(me, String(fd.get("degreeId") ?? ""), fd.getAll("departmentIds").map(String), { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") });
    revalidatePath("/masters/degree-links");
    return { ok: r.count === 0 ? "Saved. This degree now offers every department." : `Saved. This degree offers ${r.count} ${r.count === 1 ? "department" : "departments"}.` };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
}
