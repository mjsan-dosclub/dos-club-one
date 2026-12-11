import "server-only";
import { db } from "@/lib/db";
import { formatClock, formatDay } from "@/lib/format-time";
import { liveMember, todayInIndia } from "@/lib/chapter";
import { profileComplete } from "@/lib/validation/member";
import { sendEmail, type EmailMessage, type SendResult } from "./email/send";
import { emailAssets, finishRegistrationReminder, newRegistrationAlert } from "./email/templates";
import { runtimeFlags, zoomMayRegister, type RuntimeFlags } from "./runtime-flags";

/** DC-243: the DOS Club inbox that hears about every finished registration. */
export const NEW_REGISTRATION_ALERT_TO = "info@descienceosclub.com";
/** A member is not reminded again within this many hours, so a double click does not send two emails. */
export const REMINDER_GAP_HOURS = 24;

export type MailDeps = { mail?: (m: EmailMessage) => Promise<SendResult>; flags?: RuntimeFlags; origin?: string; now?: Date };
const originOf = (d: MailDeps) => (d.origin ?? process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
const setLogo = (origin: string) => { emailAssets.logoUrl = origin.startsWith("https://") ? `${origin}/brand/dos-club-logo.png` : undefined; };

/** After registration is saved. Never throws and never undoes the registration; the log carries a reason only, never an address or name. */
export async function notifyNewRegistration(memberId: string, deps: MailDeps = {}): Promise<void> {
  try {
    if (!zoomMayRegister(deps.flags ?? runtimeFlags(), { email: NEW_REGISTRATION_ALERT_TO, isTest: false })) return; // off the live site only the test list gets email
    const m = await db.member.findUnique({ where: { id: memberId }, include: { chapter: { select: { name: true } } } });
    if (!m) return;
    setLogo(originOf(deps));
    const at = deps.now ?? new Date();
    const when = `${formatDay(at)} ${todayInIndia(at).slice(0, 4)}, ${formatClock(at)}`; // India time, the app's one zone (DC-156)
    const mail = newRegistrationAlert({ name: m.name, email: m.email, college: m.college ?? "", chapter: m.chapter?.name ?? "DOS Club common chapter", when });
    const res = await (deps.mail ?? sendEmail)({ to: { email: NEW_REGISTRATION_ALERT_TO }, subject: mail.subject, text: mail.text, html: mail.html, idempotencyKey: `registration-alert-${memberId}` });
    if (res.ok) await db.emailMessage.create({ data: { provider: res.provider, providerMessageId: res.id, kind: "registration_alert", memberId } });
    else console.warn(`registration: alert email not sent, reason ${res.reason}`);
  } catch (e) {
    console.warn(`registration: alert email failed with ${e instanceof Error ? e.name : "an error"}`);
  }
}

export type ReminderResult = { eligible: number; sent: number; recentlySent: number; notSent: number };

/** DC-243: Super Admin's Send reminder button. Members who signed in (active, not just invited) and have not finished registration or their details. */
export async function sendFinishReminders(deps: MailDeps = {}): Promise<ReminderResult> {
  const flags = deps.flags ?? runtimeFlags();
  const now = deps.now ?? new Date();
  const since = new Date(now.getTime() - REMINDER_GAP_HOURS * 3_600_000);
  const ms = (await db.member.findMany({ where: { ...liveMember(todayInIndia()), status: "ACTIVE", studentId: null }, orderBy: { email: "asc" } })).filter((m) => !profileComplete(m));
  const origin = originOf(deps);
  setLogo(origin);
  const r: ReminderResult = { eligible: ms.length, sent: 0, recentlySent: 0, notSent: 0 };
  for (const m of ms) {
    if (await db.emailMessage.findFirst({ where: { memberId: m.id, kind: "finish_reminder", createdAt: { gt: since } }, select: { id: true } })) { r.recentlySent += 1; continue; }
    if (!zoomMayRegister(flags, { email: m.email, isTest: false })) { r.notSent += 1; continue; }
    try {
      const mail = finishRegistrationReminder({ firstName: m.name.split(" ")[0] || m.name, signInUrl: `${origin}/sign-in` });
      const res = await (deps.mail ?? sendEmail)({ to: { email: m.email, name: m.name }, subject: mail.subject, text: mail.text, html: mail.html });
      if (res.ok) { await db.emailMessage.create({ data: { provider: res.provider, providerMessageId: res.id, kind: "finish_reminder", memberId: m.id } }); r.sent += 1; }
      else { r.notSent += 1; console.warn(`registration: reminder not sent, reason ${res.reason}`); }
    } catch (e) {
      r.notSent += 1;
      console.warn(`registration: reminder failed with ${e instanceof Error ? e.name : "an error"}`);
    }
  }
  return r;
}

export const FOLLOW_UP_DAYS = { second: 3, third: 7 } as const; // after the first reminder (owner, DC-244)
export const FOLLOW_UP_BATCH = 50;
const dayMs = 86_400_000;

/** DC-244: the daily job. Only members Super Admin has already reminded by button get reminder 2 (3 days after the first) and reminder 3, the last (7 days after the first). Never a fourth.
 *  A member who finished, was deactivated or is only invited is left out (same rules as the button). The job runs at 9:00 India time; one run sends at most FOLLOW_UP_BATCH. */
export async function sendFollowUpReminders(deps: MailDeps = {}): Promise<{ sent: number }> {
  const flags = deps.flags ?? runtimeFlags();
  const now = deps.now ?? new Date();
  const origin = originOf(deps);
  setLogo(origin);
  const ms = (await db.member.findMany({ where: { ...liveMember(todayInIndia(now)), status: "ACTIVE", studentId: null, emailMessages: { some: { kind: "finish_reminder" } } }, include: { emailMessages: { where: { kind: "finish_reminder" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } } }, orderBy: { email: "asc" } })).filter((m) => !profileComplete(m));
  let sent = 0;
  for (const m of ms) {
    if (sent >= FOLLOW_UP_BATCH) break;
    const times = m.emailMessages.map((e) => e.createdAt.getTime());
    const n = times.length;
    if (n >= 3) continue;
    const due = n === 1 ? now.getTime() - times[0]! >= FOLLOW_UP_DAYS.second * dayMs : now.getTime() - times[0]! >= FOLLOW_UP_DAYS.third * dayMs && now.getTime() - times[n - 1]! >= dayMs;
    if (!due || !zoomMayRegister(flags, { email: m.email, isTest: false })) continue;
    try {
      const mail = finishRegistrationReminder({ firstName: m.name.split(" ")[0] || m.name, signInUrl: `${origin}/sign-in`, last: n === 2 });
      const res = await (deps.mail ?? sendEmail)({ to: { email: m.email, name: m.name }, subject: mail.subject, text: mail.text, html: mail.html });
      if (res.ok) { await db.emailMessage.create({ data: { provider: res.provider, providerMessageId: res.id, kind: "finish_reminder", memberId: m.id } }); sent += 1; }
      else console.warn(`registration: follow-up not sent, reason ${res.reason}`);
    } catch (e) {
      console.warn(`registration: follow-up failed with ${e instanceof Error ? e.name : "an error"}`);
    }
  }
  return { sent };
}
