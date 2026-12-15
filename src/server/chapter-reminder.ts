import "server-only";
import { db } from "@/lib/db";
import { todayInIndia } from "@/lib/chapter";
import { normaliseEmail } from "./identity/resolve";
import { sendEmail, type EmailMessage, type SendResult } from "./email/send";
import { chapterStarted, emailAssets } from "./email/templates";

// "Remind me by email" on the Chapter-not-active card (canvas 06, DC-087).
const day = (d: Date) => d.toISOString().slice(0, 10);

/** Saves the request for the student with this email, only while their chapter has not started. Says nothing about who exists: always returns quietly. */
export async function requestStartReminder(email: string | null | undefined, now = new Date()): Promise<boolean> {
  if (!email) return false;
  const m = await db.member.findUnique({ where: { emailKey: normaliseEmail(email) }, select: { id: true } });
  return m ? requestStartReminderForMember(m.id, now) : false;
}

/** Same rule for a member we already identified (the phone app, DC-280). */
export async function requestStartReminderForMember(memberId: string, now = new Date()): Promise<boolean> {
  const m = await db.member.findUnique({ where: { id: memberId }, select: { id: true, status: true, chapter: { select: { kind: true, startsOn: true, suspendedAt: true } } } });
  if (!m || m.status === "DEACTIVATED" || !m.chapter || m.chapter.kind !== "COLLEGE" || m.chapter.suspendedAt || day(m.chapter.startsOn) <= todayInIndia(now)) return false;
  await db.chapterStartReminder.upsert({ where: { memberId: m.id }, create: { memberId: m.id }, update: { sentAt: null } });
  return true;
}

/** Daily: emails each waiting student once their chapter has started. */
export async function sendStartReminders(deps: { now?: Date; mail?: (m: EmailMessage) => Promise<SendResult>; origin?: string } = {}): Promise<{ sent: number }> {
  const today = todayInIndia(deps.now);
  const origin = (deps.origin ?? process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
  emailAssets.logoUrl = origin.startsWith("https://") ? `${origin}/brand/dos-club-logo.png` : undefined;
  const rows = await db.chapterStartReminder.findMany({ where: { sentAt: null, member: { status: { not: "DEACTIVATED" }, chapter: { startsOn: { lte: new Date(`${today}T00:00:00Z`) }, suspendedAt: null } } }, include: { member: { select: { name: true, email: true, chapter: { select: { name: true } } } } } });
  let sent = 0;
  for (const r of rows) {
    const mail = chapterStarted({ firstName: r.member.name.split(" ")[0] ?? r.member.name, chapterName: r.member.chapter?.name ?? "Your chapter", signInUrl: `${origin}/sign-in` });
    const res = await (deps.mail ?? sendEmail)({ to: { email: r.member.email, name: r.member.name }, subject: mail.subject, text: mail.text, html: mail.html });
    if (res.ok) { await db.chapterStartReminder.update({ where: { id: r.id }, data: { sentAt: new Date() } }); sent++; }
  }
  return { sent };
}
