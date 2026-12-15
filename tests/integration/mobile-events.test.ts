import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { mobileEvents, mobileEventDetail } from "@/server/mobile/events";
import { registerForSession } from "@/server/student-sessions";
import { setZoomForTests, type ZoomClient } from "@/server/zoom";
import { GET as listGET } from "@/app/api/mobile/events/route";
import { GET as detailGET } from "@/app/api/mobile/events/[id]/route";
import { POST as registerPOST } from "@/app/api/mobile/events/[id]/rsvp/route";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";

// Boards M09 (Events) and M10 (Event detail), DC-287. Same fixtures as the Home tests.
const FRI = Date.parse("2026-12-04T18:00:00+05:30");
const AFTER = Date.parse("2026-12-12T10:00:00+05:30");
const zoom: ZoomClient = {
  configured: () => true,
  validateMeeting: async () => {},
  attendance: async () => ({ meetingUuid: "u", startTime: "2026-12-04T13:30:00Z", participants: [] }),
  addRegistrant: async (_id, s) => ({ registrantId: `R-${s.email}`, joinUrl: `https://zoom.example.test/j/1?tk=${s.email}` }),
};
const member = (over: Record<string, unknown> = {}) => db.member.create({ data: { name: "Meena Test", email: "meena@college.example.test", emailKey: normaliseEmail("meena@college.example.test"), status: "ACTIVE", registeredAt: new Date(), ...over } });
const event = (n: number, date: string, over: Record<string, unknown> = {}) => db.osfEpisodes.create({ data: { episode_number: n, title: `Episode ${n}`, event_date: new Date(`${date}T00:00:00Z`), event_time: "7:00 PM - 8:00 PM", event_mode: "Online", zoom_meeting_id: "12345678901", is_active: true, is_registration_open: true, ...over } });
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const ctx = (id: number) => ({ params: Promise.resolve({ id: String(id) }) });

beforeEach(async () => {
  setZoomForTests(zoom);
  await db.certificate.deleteMany();
  await db.memberSession.deleteMany();
  await db.invite.deleteMany();
  await db.identityLink.deleteMany();
  await db.member.deleteMany();
  await db.student.deleteMany();
  await db.chapter.deleteMany({ where: { kind: "COLLEGE" } });
  for (const m of [db.osfAttendanceAudit, db.osfAttendanceOverrides, db.osfAttendanceParticipants, db.osfAttendanceTasks, db.osfAttendanceSyncs, db.osfZoomRegistrationJobs, db.osfEpisodeRegistrations, db.osfEpisodeSpeakers, db.osfHallOfFame, db.osfEpisodes, db.osfStudents]) await (m as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
});

describe("mobile Events list (M09)", () => {
  it("lists the student's sessions newest first with status, minutes and the certificate column", async () => {
    const m = await member();
    const next = await event(21, "2026-12-04");
    await event(20, "2026-11-27");
    await registerForSession(m.id, next.id, FRI);
    const rows = await mobileEvents(m.id, FRI);
    expect(rows.map((r) => r.episode)).toEqual([21]); // a past session the student never registered for is not theirs
    expect(rows[0]).toMatchObject({ id: next.id, title: "Episode 21", date: "2026-12-04", upcoming: true, registered: true, canRegister: false, status: "registered", minutes: 0, certificate: "dash" });
  });

  it("a registered past session with no Zoom report yet is pending and says it is waiting", async () => {
    const m = await member();
    const e = await event(18, "2026-11-13");
    await registerForSession(m.id, e.id, Date.parse("2026-11-12T10:00:00+05:30"));
    const rows = await mobileEvents(m.id, AFTER);
    expect(rows[0]).toMatchObject({ episode: 18, upcoming: false, status: "not_synced", certificate: "waiting" });
  });

  it("the route needs a phone session", async () => {
    const m = await member();
    expect((await listGET(new Request("http://app.test/api/mobile/events"))).status).toBe(401);
    const r = await listGET(new Request("http://app.test/api/mobile/events", { headers: await bearer(m.id) }));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ events: [] });
  });
});

describe("mobile Event detail (M10)", () => {
  it("gives the recap, the speaker and, for an upcoming registered session, the join state with no attendance", async () => {
    const m = await member();
    const e = await event(21, "2026-12-04", { recap: "First paragraph.\n\nSecond paragraph.", presenter_name: "Sam Speaker", presenter_designation: "Engineer · Example Co" });
    await registerForSession(m.id, e.id, FRI);
    const d = await mobileEventDetail(m.id, e.id, FRI);
    expect(d).toMatchObject({ id: e.id, episode: 21, title: "Episode 21", date: "2026-12-04", time: "7:00 PM - 8:00 PM", mode: "Online", upcoming: true, registered: true, attendance: null, lounge: null });
    expect(d?.recap).toBe("First paragraph.\n\nSecond paragraph.");
    expect(d?.speaker).toEqual({ name: "Sam Speaker", designation: "Engineer · Example Co" });
    expect(d?.join.state).toBe("before");
  });

  it("the attendee lounge opens only to a student who was in the call, and unsafe links are dropped", async () => {
    const m = await member();
    const e = await event(20, "2026-11-27", { recording_url: "https://rec.example.test/1", lounge_notes: "Notes.", materials: [{ title: "Slides", url: "https://s.example.test/a" }, { title: "Bad", url: "javascript:alert(1)" }] });
    await registerForSession(m.id, e.id, Date.parse("2026-11-26T10:00:00+05:30"));
    expect((await mobileEventDetail(m.id, e.id, AFTER))?.lounge).toBeNull(); // registered but not in the call
    const reg = await db.osfEpisodeRegistrations.findFirstOrThrow({ where: { episode_id: e.id } });
    await db.osfAttendanceOverrides.create({ data: { registration_id: reg.id, status: "present", note: "test" } });
    const d = await mobileEventDetail(m.id, e.id, AFTER);
    expect(d?.attendance?.status).toBe("present");
    expect(d?.lounge).toEqual({ notes: "Notes.", recordingUrl: "https://rec.example.test/1", materials: [{ title: "Slides", url: "https://s.example.test/a" }] });
  });

  it("an unknown session, or an archived one the student never joined, is a 404", async () => {
    const m = await member();
    const gone = await event(9, "2026-10-02", { archived_at: new Date() });
    expect(await mobileEventDetail(m.id, 999999, FRI)).toBeNull();
    expect(await mobileEventDetail(m.id, gone.id, FRI)).toBeNull();
    const h = await bearer(m.id);
    expect((await detailGET(new Request("http://app.test/x", { headers: h }), ctx(999999))).status).toBe(404);
    expect((await detailGET(new Request("http://app.test/x", { headers: h }), { params: Promise.resolve({ id: "abc" }) })).status).toBe(404);
    expect((await detailGET(new Request("http://app.test/x"), ctx(gone.id))).status).toBe(401);
  });
});

describe("mobile register (DC-287)", () => {
  it("registers once, is safe to repeat, and refuses without a phone session", async () => {
    const m = await member();
    const e = await event(21, "2099-12-04");
    expect((await registerPOST(new Request("http://app.test/x", { method: "POST" }), ctx(e.id))).status).toBe(401);
    const h = await bearer(m.id);
    const first = await registerPOST(new Request("http://app.test/x", { method: "POST", headers: h }), ctx(e.id));
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ ok: true, already: false });
    const again = await registerPOST(new Request("http://app.test/x", { method: "POST", headers: h }), ctx(e.id));
    expect(await again.json()).toEqual({ ok: true, already: true });
    expect(await db.osfEpisodeRegistrations.count({ where: { episode_id: e.id } })).toBe(1);
  });

  it("a session whose registration is closed answers 409, and an unknown one 404", async () => {
    const m = await member();
    const closed = await event(22, "2099-12-11", { is_registration_open: false });
    const h = await bearer(m.id);
    expect((await registerPOST(new Request("http://app.test/x", { method: "POST", headers: h }), ctx(closed.id))).status).toBe(409);
    expect((await registerPOST(new Request("http://app.test/x", { method: "POST", headers: h }), ctx(999999))).status).toBe(404);
  });
});
