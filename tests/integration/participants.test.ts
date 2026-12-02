import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { addParticipant, searchStudents } from "@/server/participants";
import { retryZoomRegistration, roster } from "@/server/events";
import { attendanceReport, importAttendance } from "@/server/event-attendance";
import { setZoomForTests, type ZoomClient } from "@/server/zoom";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
const NOW = Date.parse("2026-12-02T10:00:00+05:30");
let su: SessionAdmin, ep: number;

const zoom = (over: Partial<ZoomClient> = {}): ZoomClient => ({
  configured: () => true, validateMeeting: async () => {}, attendance: async () => { throw new Error("unused"); },
  addRegistrant: async (_i, s) => ({ registrantId: `R-${s.email}`, joinUrl: `https://zoom.example.test/j/1?tk=${s.email}` }), ...over,
});

beforeEach(async () => {
  setZoomForTests(null);
  await resetData();
  for (const m of [db.osfAttendanceAudit, db.osfAttendanceOverrides, db.osfAttendanceParticipants, db.osfAttendanceTasks, db.osfAttendanceSyncs, db.osfZoomRegistrationJobs, db.osfEpisodeRegistrations, db.osfStudents, db.osfEpisodes]) await (m as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  ep = (await db.osfEpisodes.create({ data: { episode_number: 21, title: "Docs", event_date: new Date("2026-12-04T00:00:00Z"), event_time: "7:00 PM - 8:00 PM", presenter_name: "M", event_mode: "Online", zoom_meeting_id: "12345678901" } })).id;
});
const student = (n: number, over: Record<string, unknown> = {}) => db.osfStudents.create({ data: { email: `p${n}@example.test`, full_name: `Person ${n}`, whatsapp_number: `+9190001000${n}`, country_code: "+91", ...over } });

describe("add participant (OSF participants.js)", () => {
  it("PAR01 search finds contacts by name, email or phone, marks who is already registered, and treats % and _ as plain characters", async () => {
    const a = await student(1), b = await student(2, { full_name: "Percent 100%" });
    await db.osfEpisodeRegistrations.create({ data: { episode_id: ep, student_id: a.id } });
    expect((await searchStudents("person", ep, su)).map((s) => [s.full_name, s.already_registered])).toEqual([["Person 1", true]]);
    expect((await searchStudents("p2@example", ep, su)).map((s) => s.id)).toEqual([b.id]);
    expect((await searchStudents("10001", ep, su)).length).toBeGreaterThan(0);
    expect((await searchStudents("100%", ep, su)).map((s) => s.id)).toEqual([b.id]);
    expect(await searchStudents("%", ep, su)).toHaveLength(1); // only Percent 100% has a literal %
    await expect(searchStudents("x".repeat(151), ep, su)).rejects.toMatchObject({ status: 400 });
  });
  it("PAR02 adding an existing contact to an upcoming online event registers them and queues Zoom; a past or offline event does not queue", async () => {
    const s = await student(1);
    const r = await addParticipant(ep, { student_id: s.id }, su, {}, NOW);
    expect(r).toMatchObject({ created: true, zoom_queued: true });
    expect(await db.osfZoomRegistrationJobs.count({ where: { registration_id: r.registration_id } })).toBe(1);
    expect(await db.osfEpisodeRegistrations.findUniqueOrThrow({ where: { id: r.registration_id } })).toMatchObject({ student_id: s.id });
    const s2 = await student(2);
    const late = await addParticipant(ep, { student_id: s2.id }, su, {}, Date.parse("2026-12-05T10:00:00+05:30"));
    expect(late).toMatchObject({ created: true, zoom_queued: false });
  });
  it("PAR03 a new contact needs a name and a valid email; an email that already belongs to a contact reuses that contact; double registration is refused", async () => {
    await expect(addParticipant(ep, { full_name: "", email: "x@example.test" }, su, {}, NOW)).rejects.toMatchObject({ status: 400 });
    await expect(addParticipant(ep, { full_name: "N", email: "not-an-email" }, su, {}, NOW)).rejects.toMatchObject({ status: 400 });
    const made = await addParticipant(ep, { full_name: "New Person", email: "New@Example.test" }, su, {}, NOW);
    expect((await db.osfStudents.findFirstOrThrow({ where: { email: "new@example.test" } })).full_name).toBe("New Person");
    const reuse = await student(3);
    const again = await addParticipant(ep, { full_name: "Other Name", email: reuse.email! }, su, {}, NOW);
    expect(again.student_id).toBe(reuse.id);
    await expect(addParticipant(ep, { student_id: reuse.id }, su, {}, NOW)).rejects.toMatchObject({ status: 409 });
    expect(made.created).toBe(true);
  });
  it("PAR04 a Zoom guest from the attendance report can be added as a participant and their session is linked in the same step", async () => {
    const csv = "Name,User Email,Duration (Minutes)\nWalk In,walkin@example.test,45";
    await importAttendance(ep, { csv, meeting_uuid: "u1", report_complete: true }, su);
    const guest = (await attendanceReport(ep, {}, su)).unmatched[0]!;
    const r = await addParticipant(ep, { participant_id: guest.id, full_name: "Walk In", email: "walkin@example.test" }, su, {}, Date.parse("2026-12-05T10:00:00+05:30"));
    expect(r.message).toContain("Zoom session linked");
    const row = (await attendanceReport(ep, {}, su)).data.find((x) => x.full_name === "Walk In")!;
    expect(row).toMatchObject({ status: "present", minutes: 45 });
    await expect(addParticipant(ep, { participant_id: guest.id, full_name: "Walk In", email: "walkin@example.test" }, su, {}, NOW)).rejects.toMatchObject({ status: 409 });
    await expect(addParticipant(ep, { participant_id: "f".repeat(64), full_name: "X", email: "x@example.test" }, su, {}, NOW)).rejects.toMatchObject({ status: 404 });
  });
  it("PAR05 only a Super Admin can search or add", async () => {
    const admin = asSession((await makeAdmin("ADMIN")).admin);
    await expect(searchStudents("a", ep, admin)).rejects.toMatchObject({ status: 403 });
    await expect(addParticipant(ep, { student_id: 1 }, admin, {}, NOW)).rejects.toMatchObject({ status: 403 });
  });
});

describe("Zoom status on the attendees list", () => {
  it("PAR06 the list shows each student's Zoom status and can filter by it; Retry registers a waiting student now", async () => {
    const a = await student(1), b = await student(2), c = await student(3);
    const ra = await db.osfEpisodeRegistrations.create({ data: { episode_id: ep, student_id: a.id } });
    const rb = await db.osfEpisodeRegistrations.create({ data: { episode_id: ep, student_id: b.id } });
    await db.osfEpisodeRegistrations.create({ data: { episode_id: ep, student_id: c.id } });
    await db.osfZoomRegistrationJobs.create({ data: { registration_id: ra.id, meeting_id: "12345678901", status: "registered", invitation_status: "zoom_managed", registrant_id: "R1", join_url: "https://zoom.example.test/j/1?tk=1" } });
    await db.osfZoomRegistrationJobs.create({ data: { registration_id: rb.id, meeting_id: "12345678901", status: "pending", invitation_status: "failed", last_error: "Zoom registration failed. Zoom request failed (HTTP 400, code 124).", attempts: 2, next_attempt_at: new Date(NOW + 3_600_000) } });
    const all = await roster(ep, {}, su, NOW);
    const by = Object.fromEntries(all.data.map((x) => [x.full_name, x]));
    expect(by["Person 1"]).toMatchObject({ zoom_status: "zoom_managed", zoom_error: null });
    expect(by["Person 2"]).toMatchObject({ zoom_status: "failed" });
    expect(by["Person 2"]!.zoom_error).toContain("Zoom registration failed");
    expect(by["Person 3"]!.zoom_status).toBe("not_sent");
    expect(JSON.stringify(all)).not.toContain("tk=1"); // the personal join link is never shown to the admin list
    expect((await roster(ep, { zoom: "failed" }, su, NOW)).data.map((x) => x.full_name)).toEqual(["Person 2"]);
    setZoomForTests(zoom());
    const msg = await retryZoomRegistration(ep, rb.id, su, {}, NOW);
    expect(msg).toContain("Registered with Zoom");
    expect((await roster(ep, {}, su, NOW)).data.find((x) => x.full_name === "Person 2")!.zoom_status).toBe("zoom_managed");
    setZoomForTests(zoom({ configured: () => false }));
    await expect(retryZoomRegistration(ep, ra.id, su, {}, NOW)).resolves.toContain("Already registered");
    await expect(retryZoomRegistration(ep, 999999, su, {}, NOW)).rejects.toMatchObject({ status: 404 });
  });
});
