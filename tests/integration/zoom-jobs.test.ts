import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { enqueueZoomRegistrations, processZoomJobs } from "@/server/zoom-jobs";
import { runAttendanceJob, syncFromZoom, attendanceReport } from "@/server/event-attendance";
import { createEvent, updateEvent } from "@/server/events";
import { ZoomError, type ZoomClient } from "@/server/zoom";
import { setZoomForTests } from "@/server/zoom";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
const FRI_NIGHT = Date.parse("2026-12-04T21:00:00+05:30");
let su: SessionAdmin;
let ep: number;
let regIds: number[] = [];

// The queue stamps next_attempt_at with the real clock; these tests run at a fixed Friday night, so make every waiting job due then (the tests must not depend on today's date).
const taskDueThen = () => db.osfAttendanceTasks.create({ data: { episode_id: ep, next_attempt_at: new Date(Date.parse("2026-12-01T00:00:00Z")) } });
const dueThen = () => db.osfZoomRegistrationJobs.updateMany({ data: { next_attempt_at: new Date(Date.parse("2026-12-01T00:00:00Z")) } });

function fake(over: Partial<ZoomClient> & { calls?: string[] } = {}): ZoomClient {
  const calls = over.calls ?? [];
  return {
    configured: () => true,
    validateMeeting: async (id) => { calls.push(`validate ${id}`); },
    attendance: async (id) => { calls.push(`attendance ${id}`); return { meetingUuid: "uuid-zoom", startTime: "2026-12-04T13:30:00Z", participants: [{ name: "Asha", user_email: "s1@example.test", join_time: "2026-12-04T13:31:00Z", leave_time: "2026-12-04T14:20:00Z", duration: 2940 }] }; },
    addRegistrant: async (_id, s) => { calls.push(`register ${s.email}`); return { registrantId: `R-${s.email}`, joinUrl: `https://zoom.example.test/j/1?tk=${s.email}` }; },
    ...over,
  };
}

beforeEach(async () => {
  setZoomForTests(null);
  await resetData();
  for (const m of [db.osfAttendanceAudit, db.osfAttendanceOverrides, db.osfAttendanceParticipants, db.osfAttendanceTasks, db.osfAttendanceSyncs, db.osfZoomRegistrationJobs, db.osfEpisodeRegistrations, db.osfStudents, db.osfEpisodes]) await (m as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  ep = (await db.osfEpisodes.create({ data: { episode_number: 21, title: "Docs as Code", event_date: new Date("2026-12-04T00:00:00Z"), event_time: "7:00 PM - 8:00 PM", presenter_name: "Meena", event_mode: "Online", zoom_meeting_id: "12345678901" } })).id;
  regIds = [];
  for (const n of [1, 2]) {
    const s = await db.osfStudents.create({ data: { email: `s${n}@example.test`, full_name: `Student ${n}`, whatsapp_number: `+9190000000${n}` } });
    regIds.push((await db.osfEpisodeRegistrations.create({ data: { episode_id: ep, student_id: s.id } })).id);
  }
});

describe("registrant queue (OSF zoom-jobs)", () => {
  it("ZJ01 a job is made for each registration of an online event with a Zoom meeting; offline events and a second run add nothing", async () => {
    await db.$transaction((tx) => enqueueZoomRegistrations(tx, ep));
    expect(await db.osfZoomRegistrationJobs.count()).toBe(2);
    await db.$transaction((tx) => enqueueZoomRegistrations(tx, ep));
    expect(await db.osfZoomRegistrationJobs.count()).toBe(2);
    await db.osfZoomRegistrationJobs.deleteMany();
    await db.osfEpisodes.update({ where: { id: ep }, data: { event_mode: "Offline" } });
    await db.$transaction((tx) => enqueueZoomRegistrations(tx, ep));
    expect(await db.osfZoomRegistrationJobs.count()).toBe(0);
  });
  it("ZJ02 processing registers each student, stores the personal join link and marks the job Zoom-managed", async () => {
    await db.$transaction((tx) => enqueueZoomRegistrations(tx, ep));
    const calls: string[] = [];
    await processZoomJobs({ zoom: fake({ calls }) });
    expect(calls.sort()).toEqual(["register s1@example.test", "register s2@example.test"]);
    const j = await db.osfZoomRegistrationJobs.findUniqueOrThrow({ where: { registration_id: regIds[0]! } });
    expect(j).toMatchObject({ status: "registered", invitation_status: "zoom_managed", registrant_id: "R-s1@example.test", attempts: 1, last_error: null });
    expect(j.join_url).toContain("zoom.example.test");
  });
  it("ZJ03 a failure keeps the job pending with a later retry; a rate limit stops the batch; nothing runs when Zoom is not set up", async () => {
    await db.$transaction((tx) => enqueueZoomRegistrations(tx, ep));
    await dueThen();
    let n = 0;
    await processZoomJobs({ zoom: fake({ addRegistrant: async () => { n++; throw new ZoomError("Zoom is temporarily rate-limiting requests.", 429, 300); } }), now: () => FRI_NIGHT });
    expect(n).toBe(1); // the batch stopped at the rate limit
    const limited = await db.osfZoomRegistrationJobs.findMany({ where: { invitation_status: "rate_limited" } });
    expect(limited).toHaveLength(1);
    expect(limited[0]!.next_attempt_at.getTime()).toBeGreaterThan(FRI_NIGHT + 299_000);
    await db.osfZoomRegistrationJobs.updateMany({ data: { next_attempt_at: new Date(0), invitation_status: "pending", attempts: 0 } });
    await processZoomJobs({ zoom: fake({ addRegistrant: async () => { throw new Error("boom with secret"); } }), now: () => FRI_NIGHT });
    const failed = await db.osfZoomRegistrationJobs.findMany({ where: { invitation_status: "failed" } });
    expect(failed).toHaveLength(2);
    expect(failed[0]!.last_error).toContain("Zoom registration failed");
    expect(failed[0]!.last_error).not.toContain("secret");
    expect(failed[0]!.status).toBe("pending");
    const before = await db.osfZoomRegistrationJobs.findMany({ orderBy: { registration_id: "asc" } });
    await processZoomJobs({ zoom: fake({ configured: () => false }) });
    expect(await db.osfZoomRegistrationJobs.findMany({ orderBy: { registration_id: "asc" } })).toEqual(before);
  });
});

describe("test events and the Zoom test list (DC-051)", () => {
  const flags = (o: Partial<{ production: boolean; zoomTestAllowlist: string[] }> = {}) => ({ environment: "production" as const, production: true, zoomTestAllowlist: ["s1@example.test"], ...o });
  it("ZJ06 a test event registers only the emails on ZOOM_TEST_ALLOWLIST; the others wait with a clear reason and Zoom is never called for them", async () => {
    await db.osfEpisodes.update({ where: { id: ep }, data: { is_test: true } });
    await db.$transaction((tx) => enqueueZoomRegistrations(tx, ep));
    const calls: string[] = [];
    await processZoomJobs({ zoom: fake({ calls }), flags: flags(), now: () => Date.now() + 5000 }); // the job is due "now" by the database clock; a moment ahead avoids a one-millisecond miss
    expect(calls).toEqual(["register s1@example.test"]);
    const jobs = await db.osfZoomRegistrationJobs.findMany({ orderBy: { registration_id: "asc" } });
    expect(jobs[0]).toMatchObject({ status: "registered" });
    expect(jobs[1]).toMatchObject({ status: "pending", invitation_status: "failed" });
    expect(jobs[1]!.last_error).toContain("ZOOM_TEST_ALLOWLIST");
  });
  it("ZJ07 a real event on the live site registers everyone; outside the live site only the test list is registered", async () => {
    await db.$transaction((tx) => enqueueZoomRegistrations(tx, ep));
    const calls: string[] = [];
    await processZoomJobs({ zoom: fake({ calls }), flags: flags(), now: () => Date.now() + 5000 }); // the job is due "now" by the database clock; a moment ahead avoids a one-millisecond miss
    expect(calls.sort()).toEqual(["register s1@example.test", "register s2@example.test"]);
    await db.osfZoomRegistrationJobs.deleteMany();
    await db.$transaction((tx) => enqueueZoomRegistrations(tx, ep));
    const preview: string[] = [];
    await processZoomJobs({ zoom: fake({ calls: preview }), flags: flags({ production: false }), now: () => Date.now() + 5000 });
    expect(preview).toEqual(["register s1@example.test"]);
  });
});

describe("attendance from Zoom and the Friday job", () => {
  it("ATD20 sync saves the Zoom report as a complete snapshot, matched to the students; the wrong day or no meeting is refused", async () => {
    await syncFromZoom(ep, {}, su, fake());
    const r = await attendanceReport(ep, {}, su);
    expect(r.sync).toMatchObject({ source: "zoom_api", report_complete: true, meeting_uuid: "uuid-zoom" });
    expect(r.data.find((x) => x.full_name === "Student 1")).toMatchObject({ status: "present", minutes: 49 });
    expect(r.data.find((x) => x.full_name === "Student 2")!.status).toBe("absent"); // complete report, no join evidence
    await db.osfEpisodes.update({ where: { id: ep }, data: { event_date: new Date("2026-12-11T00:00:00Z") } });
    await db.osfAttendanceSyncs.deleteMany();
    await expect(syncFromZoom(ep, {}, su, fake())).rejects.toMatchObject({ status: 409 });
    await db.osfEpisodes.update({ where: { id: ep }, data: { zoom_meeting_id: null } });
    await expect(syncFromZoom(ep, {}, su, fake())).rejects.toMatchObject({ status: 400 });
    await db.osfEpisodes.update({ where: { id: ep }, data: { zoom_meeting_id: "12345678901" } });
    await expect(syncFromZoom(ep, {}, su, fake({ configured: () => false }))).rejects.toMatchObject({ status: 503 });
  });
  it("ATD21 the job does nothing off Friday night or without Zoom; on Friday night it syncs the finished session and registers waiting students; a second run adds nothing", async () => {
    const calls: string[] = [];
    await db.$transaction((tx) => enqueueZoomRegistrations(tx, ep));
    await dueThen();
    await taskDueThen();
    expect(await runAttendanceJob({ now: Date.parse("2026-12-04T19:00:00+05:30"), zoom: fake({ calls }) })).toMatchObject({ skipped: expect.stringContaining("Friday") });
    expect(await runAttendanceJob({ now: FRI_NIGHT, zoom: fake({ configured: () => false }) })).toMatchObject({ skipped: expect.stringContaining("Zoom") });
    expect(calls).toEqual([]);
    const run = await runAttendanceJob({ now: FRI_NIGHT, zoom: fake({ calls }) });
    expect(run).toMatchObject({ synced: 1, registered: 2 });
    expect((await attendanceReport(ep, {}, su)).sync).toMatchObject({ report_complete: true });
    expect((await db.osfAttendanceTasks.findUniqueOrThrow({ where: { episode_id: ep } })).status).toBe("done");
    const again = await runAttendanceJob({ now: FRI_NIGHT + 60_000, zoom: fake({ calls }) });
    expect(again).toMatchObject({ synced: 0, registered: 0 });
    expect(calls.filter((c) => c.startsWith("attendance"))).toHaveLength(1);
  });
  it("ATD22 a session that ended less than 30 minutes ago waits; a failed sync records a safe reason and is tried again next Friday", async () => {
    expect(await runAttendanceJob({ now: Date.parse("2026-12-04T20:45:00+05:30") - 16 * 60_000, zoom: fake(), force: true })).toMatchObject({ synced: 0 }); // 8:29 PM: session ended 29 min ago
    await taskDueThen(); // the 30-minute wait above has passed by FRI_NIGHT; make the task due at that time, not at today's real clock
    const bad = fake({ attendance: async () => { throw new ZoomError("Zoom attendance is still processing or empty. Retry later; absence has not been recorded.", 202); } });
    expect(await runAttendanceJob({ now: FRI_NIGHT, zoom: bad })).toMatchObject({ synced: 0, failed: 1 });
    const t = await db.osfAttendanceTasks.findUniqueOrThrow({ where: { episode_id: ep } });
    expect(t).toMatchObject({ status: "pending", attempts: 1 });
    expect(t.last_error).toContain("still processing");
    const next = Date.parse("2026-12-11T21:00:00+05:30");
    expect(await runAttendanceJob({ now: next, zoom: fake() })).toMatchObject({ synced: 1 });
  });
});

describe("linking a Zoom meeting on the event form", () => {
  const form = (o: Record<string, unknown> = {}) => ({ episode_number: "30", title: "T", certificate_title: "T", event_mode: "Online", zoom_meeting_id: "12345678901", event_date: "2026-12-11", event_time: "7:00 PM - 8:00 PM", presenter_name: "P", ...o });
  it("ZJ04 a Zoom meeting is checked when Zoom is set up, and a refusal stops the save; without Zoom the ID is kept unchecked", async () => {
    const calls: string[] = [];
    setZoomForTests(fake({ calls }));
    await createEvent(form(), su);
    expect(calls).toEqual(["validate 12345678901"]);
    setZoomForTests(fake({ validateMeeting: async () => { throw new ZoomError("Zoom date, start time or duration does not match this episode.", 400); } }));
    await expect(createEvent(form({ episode_number: "31" }), su)).rejects.toMatchObject({ status: 400 });
    expect(await db.osfEpisodes.count({ where: { episode_number: 31 } })).toBe(0);
    setZoomForTests(fake({ configured: () => false }));
    await expect(createEvent(form({ episode_number: "32" }), su)).resolves.toBeTruthy();
  });
  it("ZJ05 saving an episode queues Zoom registrations for the students already registered", async () => {
    setZoomForTests(fake());
    await updateEvent(ep, form({ episode_number: "21", event_date: "2026-12-04", presenter_name: "Meena" }), su, {}, Date.parse("2026-12-02T10:00:00+05:30"));
    expect(await db.osfZoomRegistrationJobs.count()).toBe(2);
  });
});

import { GET as cronGet } from "@/app/api/cron/attendance/route";
import { NextRequest } from "next/server";
describe("Friday cron route", () => {
  const req = (auth?: string) => new NextRequest("http://localhost:3000/api/cron/attendance", { headers: auth ? { authorization: auth } : {} });
  it("ATD23 the route refuses to run without CRON_SECRET, with a wrong one, or with none sent; the right one runs the job (which does nothing without Zoom)", async () => {
    const saved = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    expect((await cronGet(req("Bearer x"))).status).toBe(503);
    process.env.CRON_SECRET = "cron-ok-1234";
    expect((await cronGet(req())).status).toBe(401);
    expect((await cronGet(req("Bearer wrong"))).status).toBe(401);
    const ok = await cronGet(req("Bearer cron-ok-1234"));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ ok: true, skipped: expect.any(String) });
    if (saved === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = saved;
  });
  it("ATD24 the schedule is a Friday cron, and the keep-alive stays daily", async () => {
    const { readFileSync } = await import("node:fs");
    const v = JSON.parse(readFileSync("vercel.json", "utf8")) as { crons: { path: string; schedule: string }[] };
    expect(v.crons.find((c) => c.path === "/api/cron/attendance")!.schedule).toBe("0 16 * * 5");
    expect(v.crons.find((c) => c.path === "/api/keepalive")).toBeTruthy();
  });
});
