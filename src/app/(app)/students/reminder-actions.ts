"use server";
import { sendFinishReminders, type ReminderResult } from "@/server/registration-mail";
import { requirePageAdmin } from "@/server/page-auth";

/** Super Admin only (DC-243). Returns counts, never addresses. */
export async function sendRemindersAction(): Promise<ReminderResult> {
  await requirePageAdmin(["SUPER_ADMIN"]);
  return sendFinishReminders();
}
