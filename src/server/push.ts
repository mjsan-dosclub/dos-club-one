import "server-only";
import { db } from "@/lib/db";
import { byText, like, paginate, type Page } from "@/lib/list";
import { toCsv } from "@/lib/csv-export";
import { formatClock, formatDay } from "@/lib/format-time";
import { eventStart } from "@/lib/events/time";
import { pushHistorySchema, pushSchema } from "@/lib/validation/push";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { HttpError } from "./http";
import { runtimeFlags, type RuntimeFlags } from "./runtime-flags";
import { parseOrThrow } from "./validate";

// Push notifications (M4, DC-052, DC-059; OSF server.js sendPushToAll, episode-reminders.js). Browsers only: the Android app is a later step.
type Meta = { ip?: string | null; userAgent?: string | null };
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can manage push notifications");
};

export type PushPayload = { title: string; body: string; icon?: string; badge?: string; url?: string; tag?: string };
export type Subscription = { endpoint: string; p256dh: string; auth: string };
/** Sends to one browser. Throws an error with a statusCode when the push service refuses (410 or 404 means the browser is gone). */
export type PushSender = (sub: Subscription, payload: string) => Promise<void>;
export type PushDeps = { send?: PushSender; flags?: RuntimeFlags; allowlist?: string[]; now?: () => Date };

const allowlistFromEnv = (env: Record<string, string | undefined> = process.env) => String(env.PUSH_TEST_ALLOWLIST ?? "").split(",").map((x) => x.trim()).filter(Boolean);

/** Real sender: the club's VAPID keys from the environment. Without them nothing can be sent. */
export async function defaultSender(): Promise<PushSender> {
  const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subject } = process.env;
  if (!pub || !priv || !subject) throw new HttpError(503, "Push notifications are not set up yet.");
  const webpush = await import("web-push");
  webpush.setVapidDetails(subject, pub, priv);
  return async (s, payload) => { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload); };
}

/** Outside the live site only the subscription ids on PUSH_TEST_ALLOWLIST receive anything (OSF pushAllowed). */
const reaches = (flags: RuntimeFlags, allow: string[], id: number) => flags.production || allow.includes(String(id));

export type SendSummary = { subscribers: number; reached: number; removed: number };

/** Sends to every allowed browser, drops browsers the push service says are gone, and records one history row (OSF). */
export async function sendPushToAll(payload: PushPayload, type: "Manual" | "Automated", deps: PushDeps = {}): Promise<SendSummary> {
  const flags = deps.flags ?? runtimeFlags();
  const allow = deps.allowlist ?? allowlistFromEnv();
  const subs = await db.osfPushSubscriptions.findMany();
  const targets = subs.filter((s) => reaches(flags, allow, s.id));
  const send = targets.length ? (deps.send ?? (await defaultSender())) : null;
  const body = JSON.stringify(payload);
  const dead: string[] = [];
  let reached = 0;
  if (send) {
    await Promise.allSettled(targets.map(async (s) => {
      try { await send({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, body); reached++; }
      catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 410 || code === 404) dead.push(s.endpoint); }
    }));
  }
  if (dead.length) await db.osfPushSubscriptions.deleteMany({ where: { endpoint: { in: dead } } });
  await db.osfPushNotificationHistory.create({ data: { title: payload.title, body: payload.body, url: payload.url ?? "/", type, sent_at: (deps.now ?? (() => new Date()))() } });
  return { subscribers: subs.length, reached, removed: dead.length };
}

export async function pushStats(actor: SessionAdmin) {
  requireSuper(actor);
  const [browsers, welcomeSent, appInstalls] = await Promise.all([db.osfPushSubscriptions.count(), db.osfPushSubscriptions.count({ where: { welcome_sent: true } }), db.osfMobileDevices.count()]);
  return { browsers, welcomeSent, appInstalls };
}

/** Dashboard "Total apps installed" (DC-168): members' browsers that allowed notifications. Starts at zero; the public OSF subscribers and devices are not counted. */
export async function appsInstalled(actor: SessionAdmin) {
  requireSuper(actor);
  return db.memberPushSubscription.count();
}

export async function sendManualPush(actor: SessionAdmin, raw: unknown, meta: Meta = {}, deps: PushDeps = {}): Promise<SendSummary> {
  requireSuper(actor);
  const v = parseOrThrow(pushSchema, raw);
  const summary = await sendPushToAll({ title: v.title, body: v.body, icon: "/favicon.png", badge: "/favicon.png", url: v.url ?? "/" }, "Manual", deps);
  await db.$transaction((tx) => audit(tx, { actorId: actor.id, action: "push.send", entity: "push", after: { title: v.title, reached: summary.reached, subscribers: summary.subscribers }, ...meta }));
  return summary;
}

// ── History ────────────────────────────────────────────────────────────────
export type HistoryRow = { id: number; title: string; body: string; url: string | null; type: string; sent_at: string };
const istStart = (d: string) => new Date(`${d}T00:00:00+05:30`).toISOString();
const istNextDay = (d: string) => new Date(new Date(`${d}T00:00:00+05:30`).getTime() + 86_400_000).toISOString();

export async function listHistory(actor: SessionAdmin, rawQuery: unknown): Promise<Page<HistoryRow>> {
  requireSuper(actor);
  const q = parseOrThrow(pushHistorySchema, rawQuery);
  const from = q.from ? istStart(q.from) : null;
  const to = q.to ? istNextDay(q.to) : null;
  let rows: HistoryRow[] = (await db.osfPushNotificationHistory.findMany()).map((h) => ({ id: h.id, title: h.title, body: h.body, url: h.url, type: h.type, sent_at: (h.sent_at ?? new Date(0)).toISOString() }));
  rows = rows.filter((h) => (!q.type || h.type === q.type) && (!from || h.sent_at >= from) && (!to || h.sent_at < to) && (!q.search || like(h.title, q.search) || like(h.body, q.search)));
  const cmp: Record<string, (a: HistoryRow, b: HistoryRow) => number> = {
    newest: (a, b) => b.sent_at.localeCompare(a.sent_at) || b.id - a.id, oldest: (a, b) => a.sent_at.localeCompare(b.sent_at) || a.id - b.id,
    title: (a, b) => byText(a.title, b.title) || a.id - b.id, title_desc: (a, b) => byText(b.title, a.title) || b.id - a.id,
    type: (a, b) => byText(a.type, b.type) || b.sent_at.localeCompare(a.sent_at), type_desc: (a, b) => byText(b.type, a.type) || b.sent_at.localeCompare(a.sent_at),
  };
  rows = [...rows].sort(cmp[q.sort]!);
  return { data: paginate(rows, q.page, q.page_size), total: rows.length, page: q.page, page_size: q.page_size };
}

export const istText = (iso: string) => { const d = new Date(iso); return `${formatDay(d)} ${new Date(d.getTime() + 19_800_000).getUTCFullYear()}, ${formatClock(d)}`; };

export async function historyCsv(actor: SessionAdmin, rawQuery: unknown): Promise<string> {
  const base = { ...(rawQuery as object), page_size: 50 };
  const first = await listHistory(actor, { ...base, page: 1 });
  const rows = [...first.data];
  for (let page = 2; page <= Math.ceil(first.total / 50); page++) rows.push(...(await listHistory(actor, { ...base, page })).data);
  return toCsv(["Date and time (IST)", "Type", "Title", "Body", "Link"], rows.map((h) => [istText(h.sent_at), h.type, h.title, h.body, h.url ?? ""]));
}

export async function deleteHistory(actor: SessionAdmin, ids: number[], meta: Meta = {}): Promise<{ deleted: number }> {
  requireSuper(actor);
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 10_000 || ids.some((i) => !Number.isInteger(i) || i < 1)) throw new HttpError(400, "Choose the history entries to delete.");
  return db.$transaction(async (tx) => {
    const r = await tx.osfPushNotificationHistory.deleteMany({ where: { id: { in: ids } } });
    await audit(tx, { actorId: actor.id, action: "push.history_delete", entity: "push", after: { deleted: r.count }, ...meta });
    return { deleted: r.count };
  });
}

export async function deleteAllHistory(actor: SessionAdmin, confirmation: unknown, meta: Meta = {}): Promise<{ deleted: number }> {
  requireSuper(actor);
  if (String(confirmation ?? "").trim() !== "DELETE ALL") throw new HttpError(400, "Type DELETE ALL to confirm.");
  return db.$transaction(async (tx) => {
    const r = await tx.osfPushNotificationHistory.deleteMany({});
    await audit(tx, { actorId: actor.id, action: "push.history_delete_all", entity: "push", after: { deleted: r.count }, ...meta });
    return { deleted: r.count };
  });
}

// ── Automated pushes ───────────────────────────────────────────────────────
const dayOf = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
const icon = (url: string | null) => (url?.startsWith("http") ? url : "/favicon.png");
/** Read only when a notice is really sent (DC-363). */
const coverOf = async (id: number) => (await db.osfEpisodes.findUnique({ where: { id }, select: { cover_photo_url: true } }))?.cover_photo_url ?? null;

/** 30 minutes before and at the start (OSF processEpisodeReminders). Each notice goes once: it is claimed before sending. Never for silent, test or inactive events. */
export async function processEpisodeReminders(now = Date.now(), graceMinutes = 0, deps: PushDeps = {}): Promise<{ sent: number }> {
  const episodes = await db.osfEpisodes.findMany({ where: { is_active: true, is_silent: false, is_test: false } });
  let sent = 0;
  for (const e of episodes) {
    const start = eventStart({ event_date: dayOf(e.event_date), event_time: e.event_time });
    if (start === null) continue;
    const minutesAway = (start - now) / 60_000;
    const kind = e.reminder_sent === false && minutesAway >= 29 - graceMinutes && minutesAway <= 31 ? "reminder" : !e.starting_now_sent && minutesAway >= -2 - graceMinutes && minutesAway <= 2 ? "starting" : null;
    if (!kind) continue;
    const claim = await db.osfEpisodes.updateMany({
      where: { id: e.id, is_active: true, is_silent: false, is_test: false, event_date: e.event_date, event_time: e.event_time, ...(kind === "reminder" ? { reminder_sent: false } : { starting_now_sent: false }) },
      data: kind === "reminder" ? { reminder_sent: true } : { starting_now_sent: true },
    });
    if (claim.count === 0) continue;
    await sendPushToAll({
      title: kind === "reminder" ? "⏰ Starting in 30 Minutes!" : "🚀 Episode Starting Now!",
      body: kind === "reminder" ? `"${e.title}" by ${e.presenter_name} begins soon. Join now!` : `"${e.title}" by ${e.presenter_name} is live! Open the app to join.`,
      icon: icon(await coverOf(e.id)), badge: "/favicon.png", url: `/register/episode-${e.episode_number}`, tag: `${kind === "reminder" ? "reminder-30" : "live"}-ep-${e.episode_number}`,
    }, "Automated", deps);
    sent++;
  }
  return { sent };
}

/** The new-episode announcement, sent when an event is created. Never for silent or test events (DC-051). */
export async function notifyNewEpisode(episodeId: number, deps: PushDeps = {}): Promise<{ sent: boolean }> {
  const e = await db.osfEpisodes.findUnique({ where: { id: episodeId } });
  if (!e || e.is_silent || e.is_test || e.is_active === false) return { sent: false };
  const when = e.event_date ? e.event_date.toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }) : "";
  await sendPushToAll({
    title: "🎉 New Episode Announced!", body: `EP ${e.episode_number}: "${e.title}" by ${e.presenter_name} — ${when} at ${e.event_time}. Register now!`,
    icon: icon(await coverOf(e.id)), badge: "/favicon.png", url: `/register/episode-${e.episode_number}`, tag: `new-episode-${e.episode_number}`,
  }, "Automated", deps);
  return { sent: true };
}
