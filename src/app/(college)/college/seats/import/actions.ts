"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { MAX_CSV_BYTES } from "@/lib/csv";
import { previewImport, runImport, type ImportPreview, type ImportRun } from "@/server/college-import";
import { HttpError } from "@/server/http";
import { requireCollegeAdmin } from "@/server/page-auth";

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}

export type CheckResult = { ok: true; preview: ImportPreview } | { ok: false; error: string };
export type ImportResult = { ok: true; run: ImportRun } | { ok: false; error: string };

async function fileOf(formData: FormData) {
  const f = formData.get("file");
  if (!(f instanceof File) || f.size === 0) return null;
  if (f.size > MAX_CSV_BYTES * 2) return { name: f.name, type: f.type, bytes: new Uint8Array(MAX_CSV_BYTES + 1) }; // far too large: the size rule answers, the bytes are never read
  return { name: f.name, type: f.type, bytes: new Uint8Array(await f.arrayBuffer()) };
}
function problem(e: unknown): string {
  if (e instanceof HttpError) return e.publicMessage;
  if (e instanceof z.ZodError) return "Check the file and try again.";
  throw e;
}

/** Step 1 to 2: reads the file and checks every row. Saves nothing. */
export async function checkImportAction(formData: FormData): Promise<CheckResult> {
  const me = await requireCollegeAdmin();
  const file = await fileOf(formData);
  if (!file) return { ok: false, error: "Choose a .csv file first." };
  try {
    return { ok: true, preview: await previewImport(me, file) };
  } catch (e) {
    return { ok: false, error: problem(e) };
  }
}

/** Step 2 to 3: checks the file again on the server, then adds the Ready rows. */
export async function runImportAction(formData: FormData): Promise<ImportResult> {
  const me = await requireCollegeAdmin();
  const file = await fileOf(formData);
  if (!file) return { ok: false, error: "Choose a .csv file first." };
  try {
    const run = await runImport(me, file, await meta());
    revalidatePath("/college/seats");
    revalidatePath("/college/students");
    return { ok: true, run };
  } catch (e) {
    return { ok: false, error: problem(e) };
  }
}
