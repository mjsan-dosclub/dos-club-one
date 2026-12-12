import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { mobileHome } from "@/server/mobile/home";
import { registerForSession } from "@/server/student-sessions";
import { setZoomForTests, type ZoomClient } from "@/server/zoom";
import { GET as homeGET } from "@/app/api/mobile/home/route";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";

// Board M08 data (DC-284). Same fixtures as the web Home tests.
const FRI = Date.parse("2026-12-04T18:00:00+05:30"); // before the 7 PM session
const zoom: ZoomClient = {
  configured: () => true,
  validateMeeting: async () => {},
  attendance: async () => ({ meetingUuid: "u", startTime: "2026-12-04T13:30:00Z", participants: [] }),
  addRegistrant: async (_id, s) => ({ registrantId: `R-${s.email}`, joinUrl: `https://zoom.example.test/j/1?tk=${s.email}` }),
};
const member = (over: Record<string, unknown> = {}) => db.member.create({ data: { name: "Meena Test", email: "meena@college.example.test", emailKey: normaliseEmail("meena@college.example.test"), status: "ACTIVE", registeredAt: new Date(), ...over } });
const event = (n: number, over: Record<string, unknown> = {}) => db.osfEpisodes.create({ data: { episode_number: n, title: `Episode ${n}`, event_date: new Date("2026-12-04T00:00:00Z"), event_time: "7:00 PM - 8:00 PM", event_mode: "Online", zoom_meeting_id: "12345678901", is_active: true, is_registration_open: true, ...over } });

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

describe("mobile Home (M08)", () => {
  it("gives the chapter, the next session with its join state and personal link, and the ready certificates", async () => {
    const ch = await db.chapter.create({ data: { name: "Sample College", seats: 10, startsOn: new Date("2026-11-01"), endsOn: new Date("2027-10-31") } });
    const m = await member({ chapterId: ch.id });
    const e = await event(21);
    await registerForSession(m.id, e.id, FRI);
    await db.certificate.create({ data: { certificateId: "OSF-TEST-0001", memberId: m.id, episodeId: 20, episodeNumber: 20, recipientName: "Meena Test", certificateTitle: "Participation", sessionDate: new Date("2026-11-27"), seconds: 3200 } });
    const h = await mobileHome(m.id, FRI);
    expect(h.name).toBe("Meena Test");
    expect(h.chapter).toEqual({ name: "Sample College", validUntil: "2027-10-31", week: 5, graceDaysLeft: null });
    expect(h.next).toMatchObject({ id: e.id, episode: 21, title: "Episode 21", startsAt: "2026-12-04T13:30:00.000Z", mode: "Online", registered: true, canRegister: false });
    expect(h.next?.join.state).toBe("before");
    expect(h.next?.join.opensAt).toBe("2026-12-04T13:15:00.000Z"); // 15 minutes before the start
    expect(h.certificates).toEqual({ ready: 1 });
    expect(h.recent).toEqual([]);
  });

  it("the Zoom link appears only for the registered student, and a student who is not registered can register", async () => {
    const m = await member();
    const e = await event(21);
    const before = await mobileHome(m.id, FRI);
    expect(before.next).toMatchObject({ registered: false, canRegister: true });
    expect(before.next?.join.url).toBeNull();
    await registerForSession(m.id, e.id, FRI);
    const open = await mobileHome(m.id, Date.parse("2026-12-04T18:50:00+05:30"));
    expect(open.next?.join.state).toBe("open");
    expect(open.next?.join.url).toContain("zoom.example.test");
  });

  it("with no session scheduled, next is null; without a chapter the programme week is used", async () => {
    const m = await member();
    const h = await mobileHome(m.id, FRI);
    expect(h.next).toBeNull();
    expect(h.chapter.name).toBe("DOS Club");
    expect(h.chapter.validUntil).toBeNull();
  });

  it("the route needs a phone session and answers with the same data", async () => {
    const m = await member();
    await event(21);
    expect((await homeGET(new Request("http://app.test/api/mobile/home"))).status).toBe(401);
    expect((await homeGET(new Request("http://app.test/api/mobile/home", { headers: { authorization: "Bearer nope" } }))).status).toBe(401);
    const token = await createMemberSession(m.id, { ttlMs: MOBILE_SESSION_MS });
    const r = await homeGET(new Request("http://app.test/api/mobile/home", { headers: { authorization: `Bearer ${token}` } }));
    expect(r.status).toBe(200);
    expect((await r.json()).name).toBe("Meena Test");
  });
});
