import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { hasSubscription, pushNudges, removeSubscription, saveSubscription } from "@/server/member-push";
import { ensureStudentForMember } from "@/server/member-student";
import type { RuntimeFlags } from "@/server/runtime-flags";
import { resetData } from "../helpers";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-10T10:00:00Z");
const LIVE: RuntimeFlags = { environment: "production", production: true, zoomTestAllowlist: [] };
const DEV = (allow: string[] = []): RuntimeFlags => ({ environment: "development", production: false, zoomTestAllowlist: allow });
const sub = (n: number) => ({ endpoint: `https://push.example.test/send/${n}`, p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" });
let degreeId = "";
let departmentId = "";
let n = 0;

async function student(over: Record<string, unknown> = {}) {
  n++;
  const email = `npush${n}@college.example.test`;
  const m = await db.member.create({
    data: { name: `Push ${n}`, email, emailKey: normaliseEmail(email), status: "ACTIVE", mobile: `90000${30000 + n}`, yearOfStudy: "2nd year", college: "Sample College", courseStartYear: 2025, passOutYear: 2029, degreeId, departmentId, registeredAt: new Date(NOW - 8 * DAY), ...over },
  });
  await ensureStudentForMember(m.id);
  return m;
}

beforeEach(async () => {
  await resetData();
  await db.member.deleteMany();
  degreeId = (await db.degree.upsert({ where: { nameKey: "b.e." }, create: { name: "B.E.", nameKey: "b.e.", level: "UG" }, update: { isActive: true } })).id;
  departmentId = (await db.department.upsert({ where: { nameKey: "computer science" }, create: { name: "Computer Science", nameKey: "computer science" }, update: { isActive: true } })).id;
  if (!(await db.studentStatus.findFirst({ where: { isDefault: true } }))) await db.studentStatus.create({ data: { name: "Active", nameKey: "active-test", isDefault: true } });
});

describe("nudge push delivery (DC-076)", () => {
  it("NPU01 a subscription must be a secure endpoint with valid keys; saving twice keeps one; a browser moves to the latest student; remove works", async () => {
    const a = await student();
    await expect(saveSubscription(a.id, { ...sub(1), endpoint: "http://insecure.example.test/x" })).rejects.toThrow();
    await expect(saveSubscription(a.id, { ...sub(1), auth: "bad key!" })).rejects.toThrow();
    await saveSubscription(a.id, sub(1));
    await saveSubscription(a.id, sub(1));
    expect(await db.memberPushSubscription.count()).toBe(1);
    const b = await student();
    await saveSubscription(b.id, sub(1));
    expect(await hasSubscription(a.id)).toBe(false);
    expect(await hasSubscription(b.id)).toBe(true);
    await removeSubscription(a.id, sub(1).endpoint); // not theirs any more: nothing happens
    expect(await hasSubscription(b.id)).toBe(true);
    await removeSubscription(b.id, sub(1).endpoint);
    expect(await hasSubscription(b.id)).toBe(false);
  });

  it("NPU02 sends one push per student with their new nudges, marks them pushed, and sends nothing the next time", async () => {
    const a = await student();
    await saveSubscription(a.id, sub(1));
    const sent: string[] = [];
    const send = async (_s: unknown, payload: string) => { sent.push(payload); };
    const r = await pushNudges({ send, flags: LIVE, now: NOW });
    expect(r).toMatchObject({ students: 1, sent: 1 });
    expect(sent.length).toBe(1);
    expect(JSON.parse(sent[0]!)).toMatchObject({ title: "Finish your profile", url: "/student/profile" });
    expect((await db.nudge.findFirstOrThrow({ where: { memberId: a.id } })).pushedAt).not.toBeNull();
    expect(await pushNudges({ send, flags: LIVE, now: NOW })).toMatchObject({ sent: 0 });
    expect(sent.length).toBe(1);
  });

  it("NPU03 a dismissed nudge is not pushed; a student with no subscribed browser gets nothing", async () => {
    const a = await student();
    const plain = await student();
    await saveSubscription(a.id, sub(1));
    const { ensureNudges } = await import("@/server/nudges");
    await ensureNudges(a.id, NOW);
    await db.nudge.updateMany({ where: { memberId: a.id }, data: { dismissedAt: new Date() } });
    const sent: string[] = [];
    await pushNudges({ send: async (_s, p) => { sent.push(p); }, flags: LIVE, now: NOW });
    expect(sent).toEqual([]);
    expect(await db.nudge.count({ where: { memberId: plain.id } })).toBe(0);
  });

  it("NPU04 outside the live site only addresses on the test list receive a push", async () => {
    const a = await student();
    await saveSubscription(a.id, sub(1));
    const sent: string[] = [];
    const send = async (_s: unknown, p: string) => { sent.push(p); };
    expect(await pushNudges({ send, flags: DEV(), now: NOW })).toMatchObject({ students: 0, sent: 0 });
    expect(sent).toEqual([]);
    expect(await pushNudges({ send, flags: DEV([a.email]), now: NOW })).toMatchObject({ sent: 1 });
    expect(sent.length).toBe(1);
  });

  it("NPU05 a browser the push service says is gone is removed; the nudge is retried when no browser got it", async () => {
    const a = await student();
    await saveSubscription(a.id, sub(1));
    const gone = async () => { throw Object.assign(new Error("gone"), { statusCode: 410 }); };
    expect(await pushNudges({ send: gone, flags: LIVE, now: NOW })).toMatchObject({ sent: 0, removed: 1 });
    expect(await hasSubscription(a.id)).toBe(false);
    expect((await db.nudge.findFirstOrThrow({ where: { memberId: a.id } })).pushedAt).toBeNull();
  });

  it("NPU06 several new nudges become one push that points to Home", async () => {
    const a = await student();
    await saveSubscription(a.id, sub(1));
    const skill = await db.ontSkill.findFirstOrThrow({ where: { isActive: true } });
    const studentId = (await db.member.findUniqueOrThrow({ where: { id: a.id } })).studentId!;
    await db.studentProject.create({ data: { studentId, title: "App", description: "d", skillCodes: [skill.code], createdAt: new Date(NOW - DAY) } });
    const sent: string[] = [];
    await pushNudges({ send: async (_s, p) => { sent.push(p); }, flags: LIVE, now: NOW });
    expect(sent.length).toBe(1);
    expect(JSON.parse(sent[0]!)).toMatchObject({ url: "/home" });
    expect(JSON.parse(sent[0]!).body).toMatch(/1 more/);
  });
});

import { GET as nudgeCron } from "@/app/api/cron/nudges/route";
import { NextRequest } from "next/server";
describe("nudge job route", () => {
  const req = (auth?: string) => new NextRequest("http://localhost:3000/api/cron/nudges", { headers: auth ? { authorization: auth } : {} });
  it("NPU07 refuses without CRON_SECRET and with a wrong or missing secret; the right secret runs the job", async () => {
    const saved = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    expect((await nudgeCron(req("Bearer x"))).status).toBe(503);
    process.env.CRON_SECRET = "cron-ok-5678";
    expect((await nudgeCron(req())).status).toBe(401);
    expect((await nudgeCron(req("Bearer wrong"))).status).toBe(401);
    const ok = await nudgeCron(req("Bearer cron-ok-5678"));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true, students: 0, sent: 0, removed: 0, chapterReminders: 0, renewalReminders: 0, idCardsDeleted: 0, teamReminders: 0, registrationFollowUps: 0, announcements: 0, pitchNotices: 0, purged: 0 });
    if (saved === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = saved;
  });
});

describe("service worker and policy", () => {
  it("NPU08 the CSP allows the same-origin worker and the worker file is not behind sign-in", async () => {
    const { buildCsp } = await import("@/lib/csp");
    expect(buildCsp("abc")).toContain("worker-src 'self'");
    const { config } = await import("@/proxy");
    expect(JSON.stringify(config.matcher)).toContain("sw.js");
    const { readFileSync } = await import("node:fs");
    expect(readFileSync("public/sw.js", "utf8")).toMatch(/addEventListener\("push"/);
  });
});
