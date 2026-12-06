import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { getSession, homeData, listSessions, registerForSession } from "@/server/student-sessions";
import { setZoomForTests, type ZoomClient } from "@/server/zoom";

const FRI = Date.parse("2026-12-04T18:00:00+05:30"); // before the 7 PM session
let calls: string[];
const fake = (): ZoomClient => ({
  configured: () => true,
  validateMeeting: async () => {},
  attendance: async () => ({ meetingUuid: "u", startTime: "2026-12-04T13:30:00Z", participants: [] }),
  addRegistrant: async (_id, s) => { calls.push(s.email); return { registrantId: `R-${s.email}`, joinUrl: `https://zoom.example.test/j/1?tk=${s.email}` }; },
});

async function member(email = "asha@college.example.test", over: Record<string, unknown> = {}) {
  return db.member.create({ data: { name: "Asha Test", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), ...over } });
}
async function event(n: number, over: Record<string, unknown> = {}) {
  return db.osfEpisodes.create({ data: { episode_number: n, title: `Episode ${n}`, event_date: new Date("2026-12-04T00:00:00Z"), event_time: "7:00 PM - 8:00 PM", event_mode: "Online", zoom_meeting_id: "12345678901", is_active: true, is_registration_open: true, ...over } });
}

beforeEach(async () => {
  calls = [];
  setZoomForTests(fake());
  await db.memberSession.deleteMany();
  await db.invite.deleteMany();
  await db.identityLink.deleteMany();
  await db.member.deleteMany();
  await db.student.deleteMany();
  await db.chapter.deleteMany({ where: { kind: "COLLEGE" } });
  for (const m of [db.osfAttendanceAudit, db.osfAttendanceOverrides, db.osfAttendanceParticipants, db.osfAttendanceTasks, db.osfAttendanceSyncs, db.osfZoomRegistrationJobs, db.osfEpisodeRegistrations, db.osfEpisodeSpeakers, db.osfHallOfFame, db.osfEpisodes, db.osfStudents]) await (m as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
});

describe("student registers for a Friday (DC-053 A)", () => {
  it("SS10 one tap creates one contact and one registration and queues Zoom once; a second tap changes nothing", async () => {
    const m = await member();
    const e = await event(21);
    const a = await registerForSession(m.id, e.id, FRI);
    const b = await registerForSession(m.id, e.id, FRI);
    expect(a.already).toBe(false);
    expect(b).toEqual({ registrationId: a.registrationId, already: true });
    expect(await db.osfStudents.count()).toBe(1);
    expect(await db.osfEpisodeRegistrations.count()).toBe(1);
    expect(await db.osfZoomRegistrationJobs.count()).toBe(1);
  });
  it("SS11 an existing OSF contact is reused by email, whatever the letter case", async () => {
    const m = await member("Asha@College.example.test");
    const old = await db.osfStudents.create({ data: { email: "asha@college.example.test", full_name: "Asha Old" } });
    const e = await event(21);
    await registerForSession(m.id, e.id, FRI);
    expect(await db.osfStudents.count()).toBe(1);
    expect((await db.osfEpisodeRegistrations.findFirstOrThrow()).student_id).toBe(old.id);
  });
  it("SS12 closed, test, archived and unknown sessions are refused", async () => {
    const m = await member();
    const e = await event(21);
    await expect(registerForSession(m.id, e.id, Date.parse("2026-12-04T19:31:00+05:30"))).rejects.toThrow(/closed/);
    const t = await event(22, { is_test: true });
    await expect(registerForSession(m.id, t.id, FRI)).rejects.toThrow(/not found/);
    const ar = await event(23, { archived_at: new Date() });
    await expect(registerForSession(m.id, ar.id, FRI)).rejects.toThrow(/not found/);
    await expect(registerForSession(m.id, 999999, FRI)).rejects.toThrow(/not found/);
    expect(await db.osfEpisodeRegistrations.count()).toBe(0);
  });
  it("SS13 a deactivated student cannot register", async () => {
    const m = await member("x@college.example.test", { status: "DEACTIVATED" });
    const e = await event(21);
    await expect(registerForSession(m.id, e.id, FRI)).rejects.toThrow(/Not allowed/);
  });
});

describe("what a student sees", () => {
  it("SS20 the join link exists only for the registered student, once Zoom has issued it; before registering there is none", async () => {
    const m = await member();
    const e = await event(21);
    expect((await getSession(m.id, e.id, FRI))!.join.url).toBeNull();
    await registerForSession(m.id, e.id, FRI);
    const d = (await getSession(m.id, e.id, FRI))!;
    expect(d.registered).toBe(true);
    expect(d.join.url).toContain("zoom.example.test");
    expect(d.join.state).toBe("before");
    expect((await getSession(m.id, e.id, Date.parse("2026-12-04T18:45:00+05:30")))!.join.state).toBe("open");
  });
  it("SS21 another student never sees this student's registration, link or attendance", async () => {
    const a = await member("a@college.example.test");
    const b = await member("b@college.example.test");
    const e = await event(21);
    await registerForSession(a.id, e.id, FRI);
    const seenByB = (await getSession(b.id, e.id, FRI))!;
    expect(seenByB.registered).toBe(false);
    expect(seenByB.join.url).toBeNull();
    expect((await listSessions(b.id, FRI)).find((r) => r.id === e.id)!.registered).toBe(false);
  });
  it("SS22 test events are invisible to students", async () => {
    const m = await member();
    const t = await event(22, { is_test: true });
    expect(await listSessions(m.id, FRI)).toEqual([]);
    expect(await getSession(m.id, t.id, FRI)).toBeNull();
  });
  it("SS23 a past session shows status and minutes; the lounge opens only to a student who was in the call", async () => {
    const m = await member();
    const e = await event(20, { event_date: new Date("2026-11-27T00:00:00Z"), lounge_notes: "Notes", recording_url: "https://example.test/rec" });
    const s = await db.osfStudents.create({ data: { email: m.email, full_name: m.name } });
    const reg = await db.osfEpisodeRegistrations.create({ data: { student_id: s.id, episode_id: e.id } });
    const after = Date.parse("2026-11-27T21:00:00+05:30");
    await db.osfAttendanceSyncs.create({ data: { episode_id: e.id, meeting_uuid: "u", source: "zoom", report_complete: true } });
    let d = (await getSession(m.id, e.id, after))!;
    expect(d.attendance!.status).toBe("absent");
    expect(d.lounge).toBeNull();
    await db.osfAttendanceParticipants.create({ data: { id: "p-ss23", episode_id: e.id, registration_id: reg.id, join_time: new Date("2026-11-27T13:30:00Z"), leave_time: new Date("2026-11-27T14:22:00Z"), duration_seconds: 52 * 60, name: "Asha", match_method: "email" } as never });
    d = (await getSession(m.id, e.id, after))!;
    expect(d.attendance).toMatchObject({ status: "present", minutes: 52, certificate: "eligible" });
    expect(d.lounge?.notes).toBe("Notes");
    const row = (await listSessions(m.id, after)).find((r) => r.id === e.id)!;
    expect(row).toMatchObject({ status: "present", minutes: 52, upcoming: false });
  });
  it("SS24 a past session the student never registered for is not listed", async () => {
    const m = await member();
    await event(19, { event_date: new Date("2026-11-20T00:00:00Z") });
    expect(await listSessions(m.id, FRI)).toEqual([]);
  });
  it("SS25 Home shows the next session, the chapter week and recent sessions", async () => {
    const ch = await db.chapter.create({ data: { kind: "COLLEGE", name: "Sample College", seats: 10, startsOn: new Date("2026-11-01T00:00:00Z"), endsOn: new Date("2027-10-31T00:00:00Z") } });
    const m = await member("h@college.example.test", { chapterId: ch.id });
    const e = await event(21);
    await registerForSession(m.id, e.id, FRI);
    const h = await homeData(m.id, FRI);
    expect(h.next?.row.id).toBe(e.id);
    expect(h.chapter).toMatchObject({ name: "Sample College", week: 5, validUntil: "2027-10-31" });
    expect(h.recent).toEqual([]);
  });
});
