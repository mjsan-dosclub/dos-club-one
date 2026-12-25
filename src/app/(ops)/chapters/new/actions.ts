"use server";
import { headers } from "next/headers";
import { z } from "zod";
import { createChapter } from "@/server/chapters";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";

export type CreateChapterState = {
  errors?: Record<string, string>;
  values?: Record<string, string>;
  /** Shown once, in this response only. Never stored or logged. */
  created?: { chapterId: string; chapterName: string; adminName: string; adminEmail: string; oneTimePassword: string };
};

const FIELDS = ["collegeName", "website", "seats", "startsOn", "adminName", "adminEmail", "extraEmail", "paymentRef", "complimentary"] as const;

export async function createChapterAction(_prev: CreateChapterState, formData: FormData): Promise<CreateChapterState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const values = Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(f) ?? "")]));
  const h = await headers();
  try {
    const r = await createChapter(values, me, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") });
    return { created: { chapterId: r.chapterId, chapterName: values.collegeName!.trim(), adminName: values.adminName!.trim(), adminEmail: values.adminEmail!.trim().toLowerCase(), oneTimePassword: r.oneTimePassword } };
  } catch (e) {
    if (e instanceof z.ZodError) {
      const errors: Record<string, string> = {};
      for (const i of e.issues) errors[String(i.path[0] ?? "form")] ??= i.message;
      return { errors, values };
    }
    if (e instanceof HttpError) {
      const fields = (e.details?.fields ?? {}) as Record<string, string>;
      return { errors: { ...fields, ...(Object.keys(fields).length ? {} : { form: e.publicMessage }) }, values };
    }
    throw e;
  }
}
