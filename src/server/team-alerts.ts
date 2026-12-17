import "server-only";
import { db } from "@/lib/db";
import { todayInIndia } from "@/lib/chapter";
import { LIMITS, REPORT_REASONS } from "@/lib/validation/zing";
import { sendEmail, type EmailMessage, type SendResult } from "./email/send";
import { emailAssets, memberReportAlert, teamRequestAccepted, teamRequestReceived, type Email } from "./email/templates";
import { defaultSender, type PushSender } from "./push";
import { runtimeFlags, zoomMayRegister, type RuntimeFlags } from "./runtime-flags";

// DC-360: alerts for team requests. Every event lands in the student's bell; instant push and email follow the "Intro requests and replies" switch.
// The text never names the other student. Outside the live site only the test list is reached (the same guard as every other email).
export type AlertDeps = { mail?: (m: EmailMessage) => Promise<SendResult>; send?: PushSender; flags?: RuntimeFlags; now?: Date; origin?: string };
const REMIND_AFTER_HOURS = 48;
const originOf = (d: AlertDeps) => (d.origin ?? process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
const setLogo = (origin: string) => { emailAssets.logoUrl = origin.startsWith("https://") ? `${origin}/brand/dos-club-logo.png` : undefined; };
const istHour = (now: Date) => new Date(now.getTime() + 19_800_000).getUTCHours();
const quiet = (now: Date) => { const h = istHour(now); return h >= LIMITS.quietFrom || h < LIMITS.quietTo; };
/** The live site may reach anyone but never a sample address; anywhere else only the test list. */
const reachable = (flags: RuntimeFlags, email: string) => zoomMayRegister(flags, { email, isTest: false }) && !(flags.production && /@example\.test$/i.test(email));
const warn = (what: string, e: unknown) => console.warn(`team alerts: ${what} failed with ${e instanceof Error ? e.name : "an error"}`); // never an address or name

async function sendMail(memberId: string, email: string, name: string, mail: Email, kind: string, deps: AlertDeps): Promise<boolean> {
  const origin = originOf(deps);
  setLogo(origin);
  try {
    const res = await (deps.mail ?? sendEmail)({ to: { email, name }, subject: mail.subject, text: mail.text, html: mail.html });
    if (!res.ok) { console.warn(`team alerts: email not sent, reason ${res.reason}`); return false; }
    await db.emailMessage.create({ data: { provider: res.provider, providerMessageId: res.id, kind, memberId } });
    return true;
  } catch (e) { warn("email", e); return false; }
}

/** Instant push. Held for the 09:00 IST batch (the nudge stays unpushed) in quiet hours or after the day's limit. */
async function pushNow(memberId: string, email: string, nudgeId: string, n: { title: string; body: string }, deps: AlertDeps, flags: RuntimeFlags, now: Date) {
  const subs = await db.memberPushSubscription.findMany({ where: { memberId } });
  if (subs.length === 0 || !reachable(flags, email) || quiet(now)) return;
  const dayStart = new Date(`${todayInIndia(now)}T00:00:00+05:30`);
  const today = await db.nudge.count({ where: { memberId, pushedAt: { gte: dayStart }, id: { not: nudgeId } } });
  if (today >= LIMITS.pushesPerDay) return;
  const send = deps.send ?? (await defaultSender());
  const payload = JSON.stringify({ title: n.title, body: n.body, url: "/zing/connect", tag: "team-requests" });
  let reached = 0;
  for (const s of subs) {
    try { await send({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, payload); reached++; }
    catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 410 || c === 404) await db.memberPushSubscription.delete({ where: { id: s.id } }).catch(() => undefined); }
  }
  if (reached > 0) await db.nudge.update({ where: { id: nudgeId }, data: { pushedAt: now } });
}

type Tell = { kind: "TEAM_REQUEST" | "TEAM_REPLY"; key: string; title: string; body: string; email?: (m: { firstName: string; url: string }) => Email; emailKind: string };
async function tellMember(memberId: string, o: Tell, deps: AlertDeps) {
  if (await db.nudge.findUnique({ where: { memberId_key: { memberId, key: o.key } }, select: { id: true } })) return; // once only
  const flags = deps.flags ?? runtimeFlags();
  const now = deps.now ?? new Date();
  const [m, z] = await Promise.all([db.member.findUnique({ where: { id: memberId }, select: { email: true, name: true, status: true } }), db.memberZing.findUnique({ where: { memberId }, select: { alertRequests: true } })]);
  if (!m) return;
  const off = z?.alertRequests === false; // the switch controls push and email; the bell always has it
  const nudge = await db.nudge.upsert({ where: { memberId_key: { memberId, key: o.key } }, create: { memberId, kind: o.kind, key: o.key, title: o.title, body: o.body, href: "/zing/connect", pushedAt: off ? now : null }, update: {} });
  if (off || m.status === "DEACTIVATED") return;
  await pushNow(memberId, m.email, nudge.id, o, deps, flags, now).catch((e) => warn("push", e));
  if (o.email && reachable(flags, m.email)) await sendMail(memberId, m.email, m.name, o.email({ firstName: m.name.split(" ")[0] || m.name, url: `${originOf(deps)}/zing/connect` }), o.emailKind, deps);
}

/** Tell the person asked that a request is waiting. Safe to call twice; a failure never blocks the request. */
export async function notifyRequest(requestId: string, deps: AlertDeps = {}) {
  const r = await db.teamRequest.findUnique({ where: { id: requestId }, select: { toId: true, hackathon: { select: { title: true } } } });
  if (!r) return;
  const h = r.hackathon.title;
  await tellMember(r.toId, { kind: "TEAM_REQUEST", key: `team-request:${requestId}`, title: "A teammate request is waiting", body: `Someone matched with you wants to team up for ${h}. Open Find your team to answer.`, email: (x) => teamRequestReceived({ ...x, hackathon: h }), emailKind: "team_request" }, deps);
}

/** Tell the sender their request was answered. Only an accept sends an email. */
export async function notifyReply(requestId: string, accepted: boolean, deps: AlertDeps = {}) {
  const r = await db.teamRequest.findUnique({ where: { id: requestId }, select: { fromId: true, hackathon: { select: { title: true } } } });
  if (!r) return;
  const h = r.hackathon.title;
  await tellMember(r.fromId, accepted
    ? { kind: "TEAM_REPLY", key: `team-reply:${requestId}`, title: "Your team request was accepted", body: `You can now see their LinkedIn, GitHub and Discord for ${h}.`, email: (x) => teamRequestAccepted({ ...x, hackathon: h }), emailKind: "team_accepted" }
    : { kind: "TEAM_REPLY", key: `team-reply:${requestId}`, title: "Your team request got a reply", body: "They cannot join this time. Your other matches are still open.", emailKind: "team_declined" }, deps);
}

/** Daily job: one reminder email for a request still open after 48 hours (not older than the 7-day expiry). Returns how many were sent. */
export async function remindUnansweredRequests(deps: AlertDeps = {}): Promise<number> {
  const flags = deps.flags ?? runtimeFlags();
  const now = deps.now ?? new Date();
  const rows = await db.teamRequest.findMany({
    where: { state: "PENDING", createdAt: { lte: new Date(now.getTime() - REMIND_AFTER_HOURS * 3_600_000), gt: new Date(now.getTime() - LIMITS.expiryDays * 86_400_000) } },
    select: { id: true, toId: true, hackathon: { select: { title: true } }, to: { select: { email: true, name: true, status: true, zing: { select: { alertRequests: true } } } } },
  });
  let sent = 0;
  for (const r of rows) {
    if (r.to.status === "DEACTIVATED" || r.to.zing?.alertRequests === false || !reachable(flags, r.to.email)) continue;
    const kind = `team_reminder:${r.id}`;
    if (await db.emailMessage.findFirst({ where: { memberId: r.toId, kind }, select: { id: true } })) continue;
    if (await sendMail(r.toId, r.to.email, r.to.name, teamRequestReceived({ firstName: r.to.name.split(" ")[0] || r.to.name, hackathon: r.hackathon.title, url: `${originOf(deps)}/zing/connect`, reminder: true }), kind, deps)) sent++;
  }
  return sent;
}

/** At once, when a student reports another: every active Super Admin gets an email with the report number and reason, never a name. */
export async function emailAdminsOfReport(reportId: string, deps: AlertDeps = {}): Promise<number> {
  const flags = deps.flags ?? runtimeFlags();
  const rep = await db.memberReport.findUnique({ where: { id: reportId }, select: { seq: true, reason: true } });
  if (!rep) return 0;
  const origin = originOf(deps);
  setLogo(origin);
  const mail = memberReportAlert({ number: `R-${String(rep.seq).padStart(4, "0")}`, reason: REPORT_REASONS[rep.reason as keyof typeof REPORT_REASONS] ?? rep.reason, url: `${origin}/hackathons/reports?id=${reportId}` });
  const admins = await db.adminUser.findMany({ where: { role: "SUPER_ADMIN", isActive: true }, select: { email: true, name: true } });
  let sent = 0;
  for (const a of admins) {
    if (!reachable(flags, a.email)) continue;
    try {
      const res = await (deps.mail ?? sendEmail)({ to: { email: a.email, name: a.name ?? undefined }, subject: mail.subject, text: mail.text, html: mail.html });
      if (res.ok) sent++; else console.warn(`team alerts: report email not sent, reason ${res.reason}`);
    } catch (e) { warn("report email", e); }
  }
  return sent;
}
