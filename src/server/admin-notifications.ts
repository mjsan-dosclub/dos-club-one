import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { BELL_SIZE, NOTIF_MODULES, NOTIF_TYPES, PAGE_SIZE, adminPushSchema, notifQuerySchema, notifSettingsSchema, type NotifType } from "@/lib/validation/notification";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { HttpError } from "./http";
import { defaultSender, type PushSender } from "./push";
import { parseOrThrow } from "./validate";

// Super Admin notifications (canvas 77, 78). Every row belongs to one Super Admin; no one else can read, open or delete it.
type Meta = { ip?: string | null; userAgent?: string | null };
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can see notifications");
};

export type NotifRow = { id: string; type: string; typeLabel: string; module: string; moduleLabel: string; title: string; body: string; href: string; action: string; needsAction: boolean; read: boolean; createdAt: string };
type Row = Prisma.AdminNotificationGetPayload<object>;
const toRow = (n: Row): NotifRow => {
  const t = NOTIF_TYPES[n.type as NotifType];
  return { id: n.id, type: n.type, typeLabel: t?.label ?? n.type, module: t?.module ?? "PLATFORM", moduleLabel: NOTIF_MODULES[(t?.module ?? "PLATFORM") as keyof typeof NOTIF_MODULES], title: n.title, body: n.body, href: n.href, action: t?.action ?? "Open", needsAction: n.needsAction && !n.doneAt, read: !!n.readAt, createdAt: n.createdAt.toISOString() };
};
const mine = (a: SessionAdmin): Prisma.AdminNotificationWhereInput => ({ adminId: a.id });
const open: Prisma.AdminNotificationWhereInput = { needsAction: true, doneAt: null };

/** Create one notification for every active Super Admin, then push it (best effort, after the rows exist). The same task never notifies twice. */
export async function notifyAdmins(o: { type: NotifType; title: string; body: string; href: string; taskKey?: string; needsAction?: boolean }, deps: { send?: PushSender } = {}): Promise<{ created: number }> {
  if (!o.href.startsWith("/") || o.href.startsWith("//")) throw new Error("A notification link must be an in-app path");
  const admins = await db.adminUser.findMany({ where: { role: "SUPER_ADMIN", isActive: true }, select: { id: true } });
  const made: string[] = [];
  for (const a of admins) {
    try {
      await db.adminNotification.create({ data: { adminId: a.id, type: o.type, title: o.title.slice(0, 200), body: o.body.slice(0, 400), href: o.href, needsAction: o.needsAction ?? false, taskKey: o.taskKey ?? null } });
      made.push(a.id);
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002") throw e; // already notified for this task
    }
  }
  await pushToAdmins(made, o.type, deps.send).catch(() => undefined);
  return { created: made.length };
}

/** Push text never carries the notification's own words or any person's details: only the type and a pointer back to the app (DC-105). */
async function pushToAdmins(adminIds: string[], type: NotifType, send?: PushSender) {
  if (adminIds.length === 0) return;
  const off = new Set((await db.adminNotificationSetting.findMany({ where: { adminId: { in: adminIds }, pushEnabled: false }, select: { adminId: true } })).map((s) => s.adminId));
  const subs = await db.adminPushSubscription.findMany({ where: { adminId: { in: adminIds.filter((id) => !off.has(id)) } } });
  if (subs.length === 0) return;
  const sender = send ?? (await defaultSender());
  const payload = JSON.stringify({ title: `DOS Club One · ${NOTIF_TYPES[type].label}`, body: "You have a new notification.", url: "/inbox", tag: "admin-notifications" });
  for (const s of subs) {
    try { await sender({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, payload); }
    catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 410 || c === 404) await db.adminPushSubscription.delete({ where: { id: s.id } }).catch(() => undefined); }
  }
}

/** The task behind a notification is done (for example the report was reviewed): it stops needing action. */
export async function completeTask(taskKey: string) {
  await db.adminNotification.updateMany({ where: { taskKey, doneAt: null }, data: { doneAt: new Date() } });
}

function whereFor(a: SessionAdmin, q: ReturnType<typeof notifQuerySchema.parse>, now = new Date()): Prisma.AdminNotificationWhereInput {
  const and: Prisma.AdminNotificationWhereInput[] = [mine(a)];
  if (q.tab === "unread") and.push({ readAt: null });
  if (q.tab === "action") and.push(open);
  if (q.type) and.push({ type: q.type });
  else if (q.module) and.push({ type: { in: (Object.keys(NOTIF_TYPES) as NotifType[]).filter((t) => NOTIF_TYPES[t].module === q.module) } });
  if (q.date) {
    const start = new Date(now);
    if (q.date === "today") start.setUTCHours(0, 0, 0, 0); else start.setTime(now.getTime() - (q.date === "7d" ? 7 : 30) * 86_400_000);
    and.push({ createdAt: { gte: start } });
  }
  return { AND: and };
}

export async function counts(a: SessionAdmin) {
  requireSuper(a);
  const [unread, action] = await Promise.all([db.adminNotification.count({ where: { ...mine(a), readAt: null } }), db.adminNotification.count({ where: { ...mine(a), ...open } })]);
  return { unread, action };
}

/** One page, newest first, with cursor paging. Tabs and filters apply to the whole set, not to rows already loaded. */
export async function listNotifications(a: SessionAdmin, raw: unknown, o: { size?: number } = {}): Promise<{ items: NotifRow[]; total: number; next: string | null }> {
  requireSuper(a);
  const q = parseOrThrow(notifQuerySchema, raw);
  const size = o.size ?? PAGE_SIZE;
  const where = whereFor(a, q);
  let after: Prisma.AdminNotificationWhereInput = {};
  if (q.cursor) {
    const [iso, id] = q.cursor.split("|");
    const t = new Date(iso ?? "");
    if (!id || Number.isNaN(t.getTime())) throw new HttpError(422, "Invalid page marker.");
    after = { OR: [{ createdAt: { lt: t } }, { createdAt: t, id: { lt: id } }] };
  }
  const [rows, total] = await Promise.all([
    db.adminNotification.findMany({ where: { AND: [where, after] }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: size + 1 }),
    db.adminNotification.count({ where }),
  ]);
  const page = rows.slice(0, size);
  const last = page[page.length - 1];
  return { items: page.map(toRow), total, next: rows.length > size && last ? `${last.createdAt.toISOString()}|${last.id}` : null };
}

export const bellItems = (a: SessionAdmin, tab: string) => listNotifications(a, { tab }, { size: BELL_SIZE });

/** Opening a notification marks it read and returns where it leads. Only the owner can open it. */
export async function openNotification(a: SessionAdmin, id: string): Promise<string> {
  requireSuper(a);
  const n = await db.adminNotification.findFirst({ where: { id, adminId: a.id } });
  if (!n) throw new HttpError(404, "Notification not found");
  if (!n.readAt) await db.adminNotification.update({ where: { id }, data: { readAt: new Date() } });
  return n.href;
}

export async function markAllRead(a: SessionAdmin) {
  requireSuper(a);
  await db.adminNotification.updateMany({ where: { ...mine(a), readAt: null }, data: { readAt: new Date() } });
}

export async function deleteNotification(a: SessionAdmin, id: string, meta: Meta = {}) {
  requireSuper(a);
  await db.$transaction(async (tx) => {
    const n = await tx.adminNotification.findFirst({ where: { id, adminId: a.id } });
    if (!n) throw new HttpError(404, "Notification not found");
    await tx.adminNotification.delete({ where: { id } });
    await audit(tx, { actorId: a.id, action: "notification.delete", entity: "admin_notification", entityId: id, before: { type: n.type, read: !!n.readAt }, ...meta });
  });
}

/** Delete all read: unread items and items still needing action are kept. */
export async function deleteAllRead(a: SessionAdmin, meta: Meta = {}): Promise<{ deleted: number }> {
  requireSuper(a);
  return db.$transaction(async (tx) => {
    const where = { adminId: a.id, readAt: { not: null }, NOT: open } satisfies Prisma.AdminNotificationWhereInput;
    const ids = (await tx.adminNotification.findMany({ where, select: { id: true } })).map((n) => n.id);
    if (ids.length) {
      await tx.adminNotification.deleteMany({ where: { id: { in: ids } } });
      await audit(tx, { actorId: a.id, action: "notification.delete_read", entity: "admin_notification", after: { count: ids.length }, ...meta });
    }
    return { deleted: ids.length };
  });
}

/** Daily job: remove READ notifications older than each admin's setting. Unread and Needs action items are never removed. */
export async function purgeReadNotifications(now = new Date()): Promise<{ deleted: number }> {
  const settings = await db.adminNotificationSetting.findMany({ select: { adminId: true, retentionDays: true } });
  const keep = new Map(settings.map((s) => [s.adminId, s.retentionDays]));
  const admins = await db.adminUser.findMany({ where: { role: "SUPER_ADMIN" }, select: { id: true } });
  let deleted = 0;
  for (const { id } of admins) {
    const days = keep.get(id) ?? 90;
    if (days === 0) continue;
    const where = { adminId: id, readAt: { lt: new Date(now.getTime() - days * 86_400_000) }, NOT: open } satisfies Prisma.AdminNotificationWhereInput;
    await db.$transaction(async (tx) => {
      const n = (await tx.adminNotification.deleteMany({ where })).count;
      if (n) await audit(tx, { actorId: null, action: "notification.purge", entity: "admin_notification", reason: `Read notifications older than ${days} days`, after: { adminId: id, count: n } });
      deleted += n;
    });
  }
  return { deleted };
}

export async function getSettings(a: SessionAdmin) {
  requireSuper(a);
  const s = await db.adminNotificationSetting.findUnique({ where: { adminId: a.id } });
  return { retentionDays: s?.retentionDays ?? 90, pushEnabled: s?.pushEnabled ?? true, hasBrowser: (await db.adminPushSubscription.count({ where: { adminId: a.id } })) > 0 };
}

export async function saveSettings(a: SessionAdmin, raw: unknown) {
  requireSuper(a);
  const v = parseOrThrow(notifSettingsSchema, raw);
  await db.adminNotificationSetting.upsert({ where: { adminId: a.id }, create: { adminId: a.id, ...v }, update: v });
}

export async function saveAdminSubscription(a: SessionAdmin, raw: unknown) {
  requireSuper(a);
  const v = parseOrThrow(adminPushSchema, raw);
  await db.adminPushSubscription.upsert({ where: { endpoint: v.endpoint }, create: { adminId: a.id, ...v }, update: { adminId: a.id, p256dh: v.p256dh, auth: v.auth } });
}
export async function removeAdminSubscription(a: SessionAdmin, endpoint: string) {
  requireSuper(a);
  await db.adminPushSubscription.deleteMany({ where: { adminId: a.id, endpoint } });
}

/** Speaker pitches arrive on the OSF site, not in One, so the daily job notices the new ones (one notification per pitch). */
export async function notifyNewPitches(deps: { send?: PushSender } = {}): Promise<{ created: number }> {
  const pitches = await db.osfSpeakerApplications.findMany({ where: { status: "new", deleted_at: null, created_at: { gte: new Date(Date.now() - 3 * 86_400_000) } }, select: { id: true }, orderBy: { id: "desc" }, take: 50 }); // only recent ones, so switching this on never floods
  let created = 0;
  for (const p of pitches) created += (await notifyAdmins({ type: "SPEAKER_PITCH", title: "New speaker pitch received", body: "A pitch arrived for a future Friday session", href: "/pitches", taskKey: `pitch:${p.id}` }, deps)).created;
  return { created };
}
