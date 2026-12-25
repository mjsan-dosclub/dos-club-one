"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { deleteChapter, reactivateChapter, resetCollegeAdminPassword, suspendChapter, updateChapter, updateCommonChapterEmail } from "@/server/chapters";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}

export type ResetState = { error?: string; result?: { adminName: string; adminEmail: string; oneTimePassword: string } };

/** Super Admin issues a new one-time password for the chapter's college admin. Shown once in this response, never stored readable or logged. */
export async function resetAdminPasswordAction(chapterId: string): Promise<ResetState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  try {
    return { result: await resetCollegeAdminPassword(chapterId, me, await meta()) };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
}

export type ChapterActionState = { error?: string; ok?: boolean };

async function run(fn: () => Promise<void>): Promise<ChapterActionState> {
  try {
    await fn();
    return { ok: true };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
}

export async function suspendAction(id: string): Promise<ChapterActionState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const r = await run(async () => suspendChapter(id, me, await meta()));
  revalidatePath(`/chapters/${id}`);
  return r;
}

export async function reactivateAction(id: string): Promise<ChapterActionState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const r = await run(async () => reactivateChapter(id, me, await meta()));
  revalidatePath(`/chapters/${id}`);
  return r;
}

export async function deleteAction(id: string): Promise<ChapterActionState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const r = await run(async () => deleteChapter(id, me, await meta()));
  if (r.ok) redirect("/chapters");
  return r;
}

export type EditState = { errors?: Record<string, string>; values?: Record<string, string> };
const FIELDS = ["collegeName", "website", "seats", "startsOn", "adminName", "adminEmail", "extraEmail", "paymentRef", "complimentary"] as const;

export async function updateChapterAction(id: string, _prev: EditState, formData: FormData): Promise<EditState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const values = Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(f) ?? "")]));
  try {
    await updateChapter(id, values, me, await meta());
  } catch (e) {
    if (e instanceof z.ZodError) {
      const errors: Record<string, string> = {};
      for (const i of e.issues) errors[String(i.path[0] ?? "form")] ??= i.message;
      return { errors, values };
    }
    if (e instanceof HttpError) {
      const f = (e.details?.fields ?? {}) as Record<string, string>;
      return { errors: Object.keys(f).length ? f : { form: e.publicMessage }, values };
    }
    throw e;
  }
  revalidatePath("/chapters");
  redirect(`/chapters/${id}`);
}

export async function updateCommonChapterAction(_prev: EditState, formData: FormData): Promise<EditState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const values = { extraEmail: String(formData.get("extraEmail") ?? "") };
  try {
    await updateCommonChapterEmail(values, me, await meta());
  } catch (e) {
    if (e instanceof z.ZodError) return { errors: { extraEmail: e.issues[0]?.message ?? "Enter a valid email" }, values };
    if (e instanceof HttpError) return { errors: { form: e.publicMessage }, values };
    throw e;
  }
  revalidatePath("/chapters");
  redirect("/chapters/common");
}
