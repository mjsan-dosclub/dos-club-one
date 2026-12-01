"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { emailProblemText } from "@/lib/email-problem";
import { HttpError } from "@/server/http";
import { requireCollegeAdmin } from "@/server/page-auth";
import { addStudent, copyAllPending, copyInviteMessage, fixEmail, importStudents, removeStudent, revokeInvite } from "@/server/seats";

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}

export type ActionState = { ok?: boolean; message?: string; error?: string; fieldErrors?: Record<string, string>; text?: string };

function fail(e: unknown): ActionState {
  if (e instanceof z.ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const i of e.issues) fieldErrors[String(i.path[0] ?? "form")] ??= i.message;
    return { error: "Check the highlighted fields.", fieldErrors };
  }
  if (e instanceof HttpError) {
    const f = (e.details?.fields ?? {}) as Record<string, string>;
    return { error: e.publicMessage, fieldErrors: f };
  }
  throw e;
}

const sentence = (r: { emailSent: boolean; emailProblem?: string }) =>
  r.emailSent ? "Invite email sent." : `The invite email could not be sent. ${emailProblemText(r.emailProblem)} Use Copy invite message and send it on WhatsApp.`;

export async function addStudentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireCollegeAdmin();
  try {
    const r = await addStudent(me, { name: formData.get("name"), email: formData.get("email") }, await meta());
    revalidatePath("/college/seats");
    return { ok: true, message: `Student added. ${sentence(r)}` };
  } catch (e) {
    return fail(e);
  }
}

export async function copyInviteAction(memberId: string): Promise<ActionState> {
  const me = await requireCollegeAdmin();
  try {
    const r = await copyInviteMessage(me, memberId, await meta());
    return { ok: true, text: r.text };
  } catch (e) {
    return fail(e);
  }
}

export async function copyAllAction(): Promise<ActionState> {
  const me = await requireCollegeAdmin();
  try {
    const r = await copyAllPending(me, await meta());
    return r.count === 0 ? { error: "No pending invites." } : { ok: true, text: r.text, message: `${r.count} invite${r.count === 1 ? "" : "s"} copied.` };
  } catch (e) {
    return fail(e);
  }
}

export async function revokeAction(memberId: string): Promise<ActionState> {
  const me = await requireCollegeAdmin();
  try {
    await revokeInvite(me, memberId, await meta());
    revalidatePath("/college/seats");
    return { ok: true, message: "Invite revoked. The seat is free again." };
  } catch (e) {
    return fail(e);
  }
}

export async function removeAction(memberId: string): Promise<ActionState> {
  const me = await requireCollegeAdmin();
  try {
    await removeStudent(me, memberId, await meta());
    revalidatePath("/college/seats");
    return { ok: true, message: "Student removed. The seat is free again." };
  } catch (e) {
    return fail(e);
  }
}

export async function fixEmailAction(memberId: string, email: string): Promise<ActionState> {
  const me = await requireCollegeAdmin();
  try {
    const r = await fixEmail(me, memberId, email, await meta());
    revalidatePath("/college/seats");
    return { ok: true, message: `Email updated. ${sentence(r)}` };
  } catch (e) {
    return fail(e);
  }
}

export type ImportState = { done?: { added: number; emailsSent: number; skipped: { line: number; message: string }[] }; error?: string };

/** Import CSV: the file is checked again on the server (extension, type, first bytes, size) before any row is read. */
export async function importCsvAction(_prev: ImportState, formData: FormData): Promise<ImportState> {
  const me = await requireCollegeAdmin();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a .csv file first." };
  if (file.size > 200 * 1024) return { error: "The file is too large (200 KB at most)." };
  try {
    const r = await importStudents(me, { name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) }, await meta());
    if (r.fileError) return { error: r.fileError };
    revalidatePath("/college/seats");
    return { done: { added: r.added, emailsSent: r.emailsSent, skipped: r.skipped } };
  } catch (e) {
    const f = fail(e);
    return { error: f.error ?? "Import failed." };
  }
}
