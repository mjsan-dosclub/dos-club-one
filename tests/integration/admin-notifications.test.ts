import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { counts, deleteAllRead, deleteNotification, listNotifications, markAllRead, notifyAdmins, openNotification, purgeReadNotifications, saveAdminSubscription, saveSettings } from "@/server/admin-notifications";
import type { SessionAdmin } from "@/server/auth/session";
import { makeAdmin, resetData } from "../helpers";

const sess = (a: { id: string; email: string; name: string }, role: "SUPER_ADMIN" | "COLLEGE_ADMIN" = "SUPER_ADMIN"): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role, totpEnabled: true, canExport: false });
let a: SessionAdmin;
let b: SessionAdmin;
const DAY = 86_400_000;
const make = (over: Record<string, unknown> = {}) => db.adminNotification.create({ data: { adminId: a.id, type: "SPEAKER_PITCH", title: "T", body: "B", href: "/pitches", ...over } as never });

beforeEach(async () => {
  await resetData();
  await db.adminNotification.deleteMany();
  await db.adminNotificationSetting.deleteMany();
  await db.adminPushSubscription.deleteMany();
  a = sess((await makeAdmin("SUPER_ADMIN")).admin);
  b = sess((await makeAdmin("SUPER_ADMIN")).admin);
});

describe("Super Admin notifications (canvas 77, 78; DC-105 to DC-107)", () => {
  it("NTF-01 only a Super Admin can read, open or delete; nobody sees another admin's rows", async () => {
    const c = sess((await makeAdmin("COLLEGE_ADMIN")).admin, "COLLEGE_ADMIN");
    const n = await make();
    for (const call of [() => listNotifications(c, {}), () => counts(c), () => openNotification(c, n.id), () => deleteNotification(c, n.id), () => markAllRead(c), () => deleteAllRead(c), () => saveSettings(c, { retentionDays: 30, pushEnabled: true })]) await expect(call()).rejects.toMatchObject({ status: 403 });
    await expect(openNotification(b, n.id)).rejects.toMatchObject({ status: 404 });
    await expect(deleteNotification(b, n.id)).rejects.toMatchObject({ status: 404 });
    expect((await listNotifications(b, {})).total).toBe(0);
  });
  it("NTF-02 pages of 20 by cursor, with tabs and filters over the whole set", async () => {
    const base = Date.now();
    for (let i = 0; i < 45; i++) await make({ createdAt: new Date(base - i * 1000), type: i % 3 === 0 ? "MEMBER_REPORT" : "SPEAKER_PITCH", needsAction: i % 3 === 0, readAt: i % 5 === 0 ? new Date() : null });
    const p1 = await listNotifications(a, {});
    expect(p1.items).toHaveLength(20);
    expect(p1.total).toBe(45);
    const p2 = await listNotifications(a, { cursor: p1.next });
    const p3 = await listNotifications(a, { cursor: p2.next });
    expect([p2.items.length, p3.items.length, p3.next]).toEqual([20, 5, null]);
    expect(new Set([...p1.items, ...p2.items, ...p3.items].map((x) => x.id)).size).toBe(45);
    const action = await listNotifications(a, { tab: "action" });
    expect(action.total).toBe(15);
    expect((await listNotifications(a, { tab: "unread" })).total).toBe(36);
    expect((await listNotifications(a, { module: "HACKATHONS" })).total).toBe(15);
    expect((await listNotifications(a, { type: "SPEAKER_PITCH", date: "today" })).total).toBe(30);
    await expect(listNotifications(a, { cursor: "garbage" })).rejects.toMatchObject({ status: 422 });
    await expect(listNotifications(a, { type: "NOT_A_TYPE" })).rejects.toMatchObject({ status: 422 });
  });
  it("NTF-03 opening marks read; Mark all as read; Needs action stays until the task is done", async () => {
    const n = await make({ type: "MEMBER_REPORT", needsAction: true, taskKey: "report:x", href: "/hackathons/reports?id=x" });
    await make();
    expect(await openNotification(a, n.id)).toBe("/hackathons/reports?id=x");
    expect(await counts(a)).toEqual({ unread: 1, action: 1 }); // read, but still needs action
    await markAllRead(a);
    expect(await counts(a)).toEqual({ unread: 0, action: 1 });
    await db.adminNotification.updateMany({ where: { taskKey: "report:x" }, data: { doneAt: new Date() } });
    expect(await counts(a)).toEqual({ unread: 0, action: 0 });
  });
  it("NTF-04 delete and Delete all read write the Audit log and keep unread and Needs action items", async () => {
    const one = await make({ readAt: new Date() });
    await deleteNotification(a, one.id);
    expect(await db.auditLog.count({ where: { action: "notification.delete", entityId: one.id } })).toBe(1);
    await make({ readAt: new Date() }); await make({ readAt: new Date() });
    await make(); // unread
    await make({ readAt: new Date(), needsAction: true }); // read but needs action
    expect((await deleteAllRead(a)).deleted).toBe(2);
    expect(await db.adminNotification.count()).toBe(2);
    expect(await db.auditLog.count({ where: { action: "notification.delete_read" } })).toBe(1);
  });
  it("NTF-05 retention job removes only old READ items, per the admin's setting, and audits it", async () => {
    const old = new Date(Date.now() - 100 * DAY);
    await make({ readAt: old, createdAt: old });                       // old read: removed at 90 days
    await make({ readAt: new Date(Date.now() - 40 * DAY) });           // 40 days: kept at 90, removed at 30
    await make({ createdAt: old });                                      // old unread: kept
    await make({ readAt: old, needsAction: true });                      // old read, needs action: kept
    await db.adminNotification.create({ data: { adminId: b.id, type: "NEW_TAGS", title: "T", body: "B", href: "/hackathons/interests", readAt: old } });
    await saveSettings(b, { retentionDays: 0, pushEnabled: true });     // b keeps until they delete
    const r = await purgeReadNotifications();
    expect(r.deleted).toBe(1);
    expect(await db.adminNotification.count({ where: { adminId: a.id } })).toBe(3);
    expect(await db.adminNotification.count({ where: { adminId: b.id } })).toBe(1);
    expect(await db.auditLog.count({ where: { action: "notification.purge" } })).toBe(1);
    await saveSettings(a, { retentionDays: 30, pushEnabled: true });
    expect((await purgeReadNotifications()).deleted).toBe(1);
    await expect(saveSettings(a, { retentionDays: 45, pushEnabled: true })).rejects.toMatchObject({ status: 422 });
  });
  it("NTF-06 every notification is pushed unless that admin switched push off; push text carries no details; the same task never repeats", async () => {
    for (const x of [a, b]) await saveAdminSubscription(x, { endpoint: `https://push.example.test/${x.id}`, p256dh: "p".repeat(20), auth: "a".repeat(10) });
    await saveSettings(b, { retentionDays: 90, pushEnabled: false });
    const send = vi.fn(async () => undefined);
    const r = await notifyAdmins({ type: "MEMBER_REPORT", title: "Asked for a phone number", body: "Report R-0001 needs review", href: "/hackathons/reports?id=1", taskKey: "report:1", needsAction: true }, { send });
    expect(r.created).toBe(2); // both get it in the app
    expect(send).toHaveBeenCalledTimes(1);
    const calls = send.mock.calls as unknown as [{ endpoint: string }, string][];
    expect(calls[0]![0].endpoint).toContain(a.id);
    expect(calls[0]![1]).not.toMatch(/phone|R-0001/);
    expect((await notifyAdmins({ type: "MEMBER_REPORT", title: "x", body: "y", href: "/hackathons/reports?id=1", taskKey: "report:1" }, { send })).created).toBe(0);
    expect(send).toHaveBeenCalledTimes(1);
    await expect(notifyAdmins({ type: "MEMBER_REPORT", title: "x", body: "y", href: "https://evil.example" })).rejects.toThrow(/in-app path/);
  });
});
