import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { clearOsfContent, makeAdmin, resetData } from "../helpers";
import { deleteAllHistory, deleteHistory, historyCsv, listHistory, notifyNewEpisode, processEpisodeReminders, pushStats, appsInstalled, sendManualPush, sendPushToAll, type PushSender } from "@/server/push";
import type { SessionAdmin } from "@/server/auth/session";
import type { RuntimeFlags } from "@/server/runtime-flags";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
const live: RuntimeFlags = { environment: "production", production: true, zoomTestAllowlist: [] };
const dev: RuntimeFlags = { environment: "development", production: false, zoomTestAllowlist: [] };
let su: SessionAdmin;
let other: SessionAdmin;
let sentTo: string[];
let payloads: string[];
const sender = (fail: Record<string, number> = {}): PushSender => async (s, p) => {
  sentTo.push(s.endpoint); payloads.push(p);
  if (fail[s.endpoint]) throw Object.assign(new Error("push service"), { statusCode: fail[s.endpoint] });
};
async function subs(n: number) {
  const out = [];
  for (let i = 1; i <= n; i++) out.push(await db.osfPushSubscriptions.create({ data: { endpoint: `https://push.example.test/${i}`, p256dh: `p${i}`, auth: `a${i}`, welcome_sent: i === 1 } }));
  return out;
}

beforeEach(async () => {
  sentTo = []; payloads = [];
  await resetData();
  await clearOsfContent();
  for (const m of [db.osfPushNotificationHistory, db.osfPushSubscriptions, db.osfMobileDevices]) await (m as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  other = asSession((await makeAdmin("ADMIN")).admin);
});

describe("sending", () => {
  it("PSH01 manual send checks title and message and the link, defaults the link to home, and is audited", async () => {
    await expect(sendManualPush(su, { title: "", body: "x" })).rejects.toThrow(/Title and message are required/);
    await expect(sendManualPush(su, { title: "T", body: " " })).rejects.toThrow(/Title and message are required/);
    await expect(sendManualPush(su, { title: "x".repeat(256), body: "b" })).rejects.toThrow(/255/);
    await expect(sendManualPush(su, { title: "T", body: "b", url: "javascript:alert(1)" })).rejects.toThrow(/https/);
    expect(await db.osfPushNotificationHistory.count()).toBe(0);
    await subs(1);
    const r = await sendManualPush(su, { title: " Hello ", body: "World" }, {}, { flags: live, send: sender() });
    expect(r).toEqual({ subscribers: 1, reached: 1, removed: 0 });
    expect(JSON.parse(payloads[0]!)).toMatchObject({ title: "Hello", body: "World", url: "/", icon: "/favicon.png" });
    expect(await db.osfPushNotificationHistory.findFirstOrThrow()).toMatchObject({ title: "Hello", body: "World", url: "/", type: "Manual" });
    expect(await db.auditLog.count({ where: { action: "push.send" } })).toBe(1);
    await sendManualPush(su, { title: "T", body: "b", url: "/register/episode-12" }, {}, { flags: live, send: sender() });
    await sendManualPush(su, { title: "T", body: "b", url: "https://example.test/x" }, {}, { flags: live, send: sender() });
  });
  it("PSH02 on the live site everyone is reached; elsewhere only the ids on the test list", async () => {
    const s = await subs(3);
    await sendPushToAll({ title: "A", body: "b" }, "Manual", { flags: live, send: sender() });
    expect(sentTo).toHaveLength(3);
    sentTo = [];
    const r = await sendPushToAll({ title: "B", body: "b" }, "Manual", { flags: dev, allowlist: [String(s[1]!.id)], send: sender() });
    expect(sentTo).toEqual(["https://push.example.test/2"]);
    expect(r).toMatchObject({ subscribers: 3, reached: 1 });
    sentTo = [];
    await sendPushToAll({ title: "C", body: "b" }, "Manual", { flags: dev, allowlist: [], send: sender() });
    expect(sentTo).toEqual([]);
  });
  it("PSH03 a browser the push service reports gone (410 or 404) is removed; other errors keep it", async () => {
    await subs(4);
    const r = await sendPushToAll({ title: "A", body: "b" }, "Manual", { flags: live, send: sender({ "https://push.example.test/1": 410, "https://push.example.test/2": 404, "https://push.example.test/3": 500 }) });
    expect(r).toEqual({ subscribers: 4, reached: 1, removed: 2 });
    expect((await db.osfPushSubscriptions.findMany({ orderBy: { id: "asc" } })).map((s) => s.endpoint)).toEqual(["https://push.example.test/3", "https://push.example.test/4"]);
  });
  it("PSH04 without the VAPID keys nothing is sent and the admin is told it is not set up", async () => {
    await subs(1);
    const keep = { ...process.env };
    delete process.env.VAPID_PUBLIC_KEY; delete process.env.VAPID_PRIVATE_KEY; delete process.env.VAPID_SUBJECT;
    try { await expect(sendManualPush(su, { title: "T", body: "b" }, {}, { flags: live })).rejects.toThrow(/not set up yet/); } finally { Object.assign(process.env, keep); }
  });
  it("PSH05 counters: browsers, welcome messages sent and app installs", async () => {
    await subs(3);
    await db.osfMobileDevices.create({ data: { token: "device-token-0000000000001" } });
    expect(await pushStats(su)).toEqual({ browsers: 3, welcomeSent: 1, appInstalls: 1 });
  });
});

describe("history", () => {
  async function seed() {
    for (let i = 1; i <= 12; i++) await db.osfPushNotificationHistory.create({ data: { title: `Title ${String(i).padStart(2, "0")}`, body: i === 3 ? "=cmd" : `Body ${i}`, url: "/", type: i % 3 ? "Manual" : "Automated", sent_at: new Date(`2026-11-${String(i).padStart(2, "0")}T10:00:00Z`) } });
  }
  it("PSH06 list: newest first, search, type, IST date range, sort, pages; bad filters refused", async () => {
    await seed();
    expect((await listHistory(su, {})).data[0]!.title).toBe("Title 12");
    expect((await listHistory(su, { page: "2" })).data).toHaveLength(2);
    expect((await listHistory(su, { search: "title 1" })).total).toBe(3);
    expect((await listHistory(su, { type: "Automated" })).total).toBe(4);
    expect((await listHistory(su, { from: "2026-11-05", to: "2026-11-06" })).total).toBe(2);
    expect((await listHistory(su, { sort: "title" })).data[0]!.title).toBe("Title 01");
    await expect(listHistory(su, { type: "x" })).rejects.toThrow(/Invalid type filter/);
    await expect(listHistory(su, { from: "2026-13-01" })).rejects.toThrow(/valid date/);
  });
  it("PSH07 CSV has the table's columns in IST and escapes formulas", async () => {
    await seed();
    const csv = await historyCsv(su, { search: "title 03" });
    const [head, row] = csv.split("\r\n");
    expect(head).toBe("Date and time (IST),Type,Title,Body,Link");
    expect(row).toContain("3 Nov 2026, 3:30 PM");
    expect(row).toContain("'=cmd");
  });
  it("PSH08 delete selected removes only those; delete all needs DELETE ALL; both audited", async () => {
    await seed();
    const rows = (await listHistory(su, {})).data;
    await expect(deleteHistory(su, [])).rejects.toThrow(/Choose the history/);
    expect(await deleteHistory(su, [rows[0]!.id, rows[1]!.id])).toEqual({ deleted: 2 });
    await expect(deleteAllHistory(su, "delete all")).rejects.toThrow(/DELETE ALL/);
    expect((await listHistory(su, {})).total).toBe(10);
    expect(await deleteAllHistory(su, "DELETE ALL")).toEqual({ deleted: 10 });
    expect((await listHistory(su, {})).total).toBe(0);
    expect(await db.auditLog.count({ where: { action: { in: ["push.history_delete", "push.history_delete_all"] } } })).toBe(2);
  });
});

describe("automated pushes", () => {
  const FRI = "2026-12-04";
  async function episode(n: number, over: Record<string, unknown> = {}) {
    return db.osfEpisodes.create({ data: { episode_number: n, title: `Episode ${n}`, presenter_name: "Meena", event_date: new Date(`${FRI}T00:00:00Z`), event_time: "7:00 PM - 8:00 PM", is_active: true, ...over } });
  }
  const at = (hhmm: string) => Date.parse(`${FRI}T${hhmm}:00+05:30`);
  it("PSH10 30 minutes before and at the start, once each; the second run of the same minute sends nothing", async () => {
    await subs(1);
    const e = await episode(21);
    const deps = { flags: live, send: sender() };
    expect(await processEpisodeReminders(at("18:00"), 0, deps)).toEqual({ sent: 0 }); // 60 minutes away
    expect(await processEpisodeReminders(at("18:30"), 0, deps)).toEqual({ sent: 1 });
    expect(await processEpisodeReminders(at("18:30"), 0, deps)).toEqual({ sent: 0 });
    expect(JSON.parse(payloads[0]!)).toMatchObject({ title: "⏰ Starting in 30 Minutes!", url: "/register/episode-21", tag: "reminder-30-ep-21" });
    expect(await processEpisodeReminders(at("19:00"), 0, deps)).toEqual({ sent: 1 });
    expect(JSON.parse(payloads[1]!).title).toBe("🚀 Episode Starting Now!");
    expect(await processEpisodeReminders(at("19:00"), 0, deps)).toEqual({ sent: 0 });
    expect(await db.osfEpisodes.findUniqueOrThrow({ where: { id: e.id } })).toMatchObject({ reminder_sent: true, starting_now_sent: true });
    expect(await db.osfPushNotificationHistory.count({ where: { type: "Automated" } })).toBe(2);
  });
  it("PSH11 a coarse scheduler: the grace minutes widen the late edge", async () => {
    await subs(1);
    await episode(21);
    expect(await processEpisodeReminders(at("18:35"), 0, { flags: live, send: sender() })).toEqual({ sent: 0 });
    expect(await processEpisodeReminders(at("18:35"), 5, { flags: live, send: sender() })).toEqual({ sent: 1 });
  });
  it("PSH12 never for silent, test or inactive events", async () => {
    await subs(1);
    await episode(21, { is_silent: true }); await episode(22, { is_test: true }); await episode(23, { is_active: false });
    expect(await processEpisodeReminders(at("18:30"), 0, { flags: live, send: sender() })).toEqual({ sent: 0 });
    expect(sentTo).toHaveLength(0);
  });
  it("PSH13 the new-episode announcement goes out once for a real event, never for silent or test", async () => {
    await subs(1);
    const a = await episode(21), s = await episode(22, { is_silent: true }), t = await episode(23, { is_test: true });
    expect(await notifyNewEpisode(a.id, { flags: live, send: sender() })).toEqual({ sent: true });
    expect(await notifyNewEpisode(s.id, { flags: live, send: sender() })).toEqual({ sent: false });
    expect(await notifyNewEpisode(t.id, { flags: live, send: sender() })).toEqual({ sent: false });
    expect(await notifyNewEpisode(99999, { flags: live, send: sender() })).toEqual({ sent: false });
    expect(JSON.parse(payloads[0]!)).toMatchObject({ title: "🎉 New Episode Announced!", url: "/register/episode-21", tag: "new-episode-21" });
    expect(JSON.parse(payloads[0]!).body).toBe('EP 21: "Episode 21" by Meena — Friday, 4 December 2026 at 7:00 PM - 8:00 PM. Register now!');
    expect(payloads).toHaveLength(1);
  });
});

describe("access", () => {
  it("PSH20 only a Super Admin", async () => {
    for (const call of [() => sendManualPush(other, { title: "T", body: "b" }), () => pushStats(other), () => listHistory(other, {}), () => historyCsv(other, {}), () => deleteHistory(other, [1]), () => deleteAllHistory(other, "DELETE ALL")])
      await expect(call()).rejects.toThrow(/Only a Super Admin/);
  });
});

import { GET as cronGet } from "@/app/api/cron/push-reminders/route";
import { NextRequest } from "next/server";
describe("reminder route", () => {
  const req = (auth?: string, qs = "") => new NextRequest(`http://localhost:3000/api/cron/push-reminders${qs}`, { headers: auth ? { authorization: auth } : {} });
  it("PSH30 refuses without CRON_SECRET, with a wrong or no secret, and a bad grace; the right secret runs the reminders", async () => {
    const saved = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    expect((await cronGet(req("Bearer x"))).status).toBe(503);
    process.env.CRON_SECRET = "cron-ok-1234";
    expect((await cronGet(req())).status).toBe(401);
    expect((await cronGet(req("Bearer wrong"))).status).toBe(401);
    expect((await cronGet(req("Bearer cron-ok-1234", "?grace=11"))).status).toBe(400);
    expect((await cronGet(req("Bearer cron-ok-1234", "?grace=abc"))).status).toBe(400);
    const ok = await cronGet(req("Bearer cron-ok-1234", "?grace=5"));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true, sent: 0 });
    if (saved === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = saved;
  });
  it("APP-01 Total apps installed counts members only: public OSF subscribers and devices are not counted; Super Admin only", async () => {
    await db.osfPushSubscriptions.upsert({ where: { endpoint: "https://push.example.test/app01" }, update: {}, create: { endpoint: "https://push.example.test/app01", p256dh: "p", auth: "a" } });
    await db.osfMobileDevices.upsert({ where: { token: "device-token-app0100000001" }, update: {}, create: { token: "device-token-app0100000001" } });
    expect(await appsInstalled(su)).toBe(0);
    await expect(appsInstalled(other)).rejects.toThrow();
  });
});
