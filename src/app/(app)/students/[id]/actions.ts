"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { changeStudentStatus, deactivateSignIn, editStudentDetails, moveStudentToRecycleBin, reactivateSignIn } from "@/server/student-admin";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { resetRegistration } from "@/server/registration-reset";
import { db } from "@/lib/db";

type ActionResult = { ok: true } | { ok: false; error: string };

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}
async function run(code: string, fn: (me: Awaited<ReturnType<typeof requirePageAdmin>>, m: Awaited<ReturnType<typeof meta>>) => Promise<void>): Promise<ActionResult> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  try {
    await fn(me, await meta());
  } catch (e) {
    if (e instanceof HttpError) return { ok: false, error: e.publicMessage };
    throw e;
  }
  revalidatePath(`/students/${code}`);
  revalidatePath("/students");
  return { ok: true };
}

export async function editDetailsAction(id: string, code: string, v: Record<string, string>): Promise<ActionResult> {
  return run(code, (me, m) => editStudentDetails(id, v, me, m));
}
export async function changeStatusAction(id: string, code: string, statusId: string, reason: string): Promise<ActionResult> {
  return run(code, (me, m) => changeStudentStatus(id, statusId, reason, me, m));
}
export async function deactivateAction(id: string, code: string, typed: string): Promise<ActionResult> {
  return run(code, (me, m) => deactivateSignIn(id, typed, me, m));
}
export async function reactivateAction(id: string, code: string): Promise<ActionResult> {
  return run(code, (me, m) => reactivateSignIn(id, me, m));
}
export async function recycleAction(id: string, code: string, reason: string): Promise<ActionResult> {
  return run(code, (me, m) => moveStudentToRecycleBin(id, reason, me, m));
}

/** Super Admin or Admin (DC-248). The page is the Super Admin profile today; the server check also allows Admin. */
export async function resetRegistrationAction(id: string, code: string): Promise<ActionResult> {
  const me = await requirePageAdmin(["SUPER_ADMIN", "ADMIN"]);
  try {
    const m = await db.member.findUnique({ where: { studentId: id }, select: { id: true } });
    if (!m) return { ok: false, error: "This student has no sign-in account yet." };
    await resetRegistration(m.id, me, await meta());
  } catch (e) {
    if (e instanceof HttpError) return { ok: false, error: e.publicMessage };
    throw e;
  }
  revalidatePath(`/students/${code}`);
  revalidatePath("/students");
  return { ok: true };
}
