import "server-only";
import { formatDay } from "@/lib/format-time";
import { sendEmail, type EmailMessage, type SendResult } from "./email/send";
import { emailAssets, renewalRecorded } from "./email/templates";

export type RenewalMailDeps = { mail?: (m: EmailMessage) => Promise<SendResult>; origin?: string };

const dayYear = (iso: string) => `${formatDay(new Date(`${iso}T00:00:00Z`))} ${iso.slice(0, 4)}`;

/**
 * Tells the college admin a renewal was recorded (DC-208, OQ-192): a plain notice, or the choose-students notice when the new seats are fewer than the students.
 * Goes to the admin address and the chapter's extra address. Sent after the renewal is saved; a failed send never undoes the renewal.
 */
export async function emailRenewalRecorded(
  c: { adminName: string | null; adminEmail: string | null; extraEmail: string | null; name: string },
  r: { termStart: string; termEnd: string; seats: number; students: number; waiting: boolean },
  deps: RenewalMailDeps = {},
): Promise<void> {
  const to = [...new Set([c.adminEmail ?? c.extraEmail, c.extraEmail].filter((e): e is string => !!e))];
  if (!to.length) return;
  const origin = (deps.origin ?? process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
  emailAssets.logoUrl = origin.startsWith("https://") ? `${origin}/brand/dos-club-logo.png` : undefined;
  const mail = renewalRecorded({ adminName: c.adminName ?? "there", chapterName: c.name, termStart: dayYear(r.termStart), termEnd: dayYear(r.termEnd), seats: r.seats, students: r.students, waiting: r.waiting, subscriptionUrl: `${origin}/college/subscription` });
  const send = deps.mail ?? sendEmail;
  for (const email of to) {
    try {
      await send({ to: { email, ...(email === c.adminEmail && c.adminName ? { name: c.adminName } : {}) }, subject: mail.subject, text: mail.text, html: mail.html });
    } catch {
      // the renewal is already saved; the Super Admin can tell the college directly
    }
  }
}
