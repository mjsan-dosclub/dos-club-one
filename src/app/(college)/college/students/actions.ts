"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { deactivateStudents, getCollegeStudent, reactivateStudent, type CollegeStudentDetail } from "@/server/college-students";
import { HttpError } from "@/server/http";
import { requireCollegeAdmin } from "@/server/page-auth";

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}

export type PanelResult = { ok: true; student: CollegeStudentDetail } | { ok: false; error: string };
export type DoneResult = { ok: true; message: string } | { ok: false; error: string };

function problem(e: unknown): string {
  if (e instanceof HttpError) return e.publicMessage;
  if (e instanceof z.ZodError) return "Check your selection and try again.";
  throw e;
}

/** Every call re-checks the admin and re-scopes to their own chapter on the server. */
export async function studentPanelAction(id: string): Promise<PanelResult> {
  const me = await requireCollegeAdmin();
  try {
    return { ok: true, student: await getCollegeStudent(me, id) };
  } catch (e) {
    return { ok: false, error: problem(e) };
  }
}

export async function deactivateAction(ids: string[], typed: string): Promise<DoneResult> {
  const me = await requireCollegeAdmin();
  try {
    const r = await deactivateStudents(me, ids, typed, await meta());
    revalidatePath("/college/students");
    revalidatePath("/college/seats");
    return { ok: true, message: r.count === 1 ? "Student deactivated." : `${r.count} students deactivated.` };
  } catch (e) {
    return { ok: false, error: problem(e) };
  }
}

export async function reactivateAction(id: string): Promise<DoneResult> {
  const me = await requireCollegeAdmin();
  try {
    await reactivateStudent(me, id, await meta());
    revalidatePath("/college/students");
    revalidatePath("/college/seats");
    return { ok: true, message: "Student reactivated." };
  } catch (e) {
    return { ok: false, error: problem(e) };
  }
}
