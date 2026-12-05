import "server-only";
import { db } from "@/lib/db";
import { addDays, liveMember, todayInIndia } from "@/lib/chapter";
import { formatDay } from "@/lib/format-time";
import { sendEmail, type EmailMessage, type SendResult } from "./email/send";
import { emailAssets, renewalReminder } from "./email/templates";

// Renewal reminders to the college admin (board 97, DC-161, DC-206): 30, 14, 7, 1 and 0 days before the term ends.
// Each day count is sent once per term end. A missed day catches up with the latest day count passed. Colleges pay offline, so the email asks them to reply to DOS Club.
export const REMINDER_DAYS = [30, 14, 7, 1, 0] as const;
const day = (d: Date) => d.toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** Daily: one reminder per chapter that is due today. Returns how many chapters were emailed. */
export async function sendRenewalReminders(deps: { now?: Date; mail?: (m: EmailMessage) => Promise<SendResult>; origin?: string } = {}): Promise<{ sent: number }> {
  const today = todayInIndia(deps.now);
  const origin = (deps.origin ?? process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
  emailAssets.logoUrl = origin.startsWith("https://") ? `${origin}/brand/dos-club-logo.png` : undefined;
  const send = deps.mail ?? sendEmail;
  const settings = await db.billingSettings.findUnique({ where: { id: 1 }, select: { contactEmail: true } });
  const chapters = await db.chapter.findMany({
    where: { kind: "COLLEGE", deletedAt: null, suspendedAt: null, endsOn: { gte: new Date(`${today}T00:00:00Z`), lte: new Date(`${addDays(today, 30)}T00:00:00Z`) }, renewals: { none: { status: "PENDING" } } },
    include: { notices: true },
  });
  let sent = 0;
  for (const c of chapters) {
    const endsOn = day(c.endsOn);
    const left = daysBetween(today, endsOn);
    const due = REMINDER_DAYS.filter((t) => t >= left).at(-1); // the smallest day count not yet passed
    if (due === undefined) continue;
    const mine = c.notices.filter((n) => day(n.termEnd) === endsOn);
    if (mine.some((n) => n.daysLeft <= due)) continue; // this one or a later one is already sent
    const primary = c.adminEmail ?? c.extraEmail;
    if (!primary) continue;
    const seatsUsed = await db.member.count({ where: { chapterId: c.id, ...liveMember(today) } });
    const mail = renewalReminder({ adminName: c.adminName ?? "there", chapterName: c.name, endDate: `${formatDay(c.endsOn)} ${endsOn.slice(0, 4)}`, daysLeft: due, seatsUsed, seatsTotal: c.seats ?? 0 });
    const to = [...new Set([primary, c.extraEmail, settings?.contactEmail].filter((e): e is string => !!e))];
    let id: string | null = null;
    let primaryResult: SendResult | null = null;
    for (const email of to) {
      const res = await send({ to: { email, ...(email === c.adminEmail && c.adminName ? { name: c.adminName } : {}) }, subject: mail.subject, text: mail.text, html: mail.html });
      if (email === primary) { primaryResult = res; id = res.ok ? res.id : null; }
    }
    // Recorded once the admin's email went out. A blocked address is recorded as bounced so it is not retried every day; any other failure is tried again tomorrow.
    if (primaryResult && (primaryResult.ok || (primaryResult.reason === "suppressed"))) {
      await db.chapterNotice.create({ data: { chapterId: c.id, termEnd: c.endsOn, daysLeft: due, bounced: !primaryResult.ok, providerMessageId: id && id !== "unknown" ? id : null } }).catch(() => undefined); // a second run at the same moment hits the unique key: ignore
      if (primaryResult.ok) sent++;
    }
  }
  return { sent };
}
