import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { collegeSessionCsv, collegeSessionsCsv, getCollegeSession, listCollegeSessions, minutesLabel } from "@/server/college-sessions";
import { normaliseEmail } from "@/server/identity/resolve";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
const meta = {};
let admin: SessionAdmin, otherAdmin: SessionAdmin, mine: string, other: string;
const NOW = Date.parse("2026-12-10T10:00:00Z");

const member = (n: string, over: Record<string, unknown> = {}) =>
  db.member.create({ data: { name: `Student ${n}`, email: `s${n}@example.test`, emailKey: normaliseEmail(`s${n}@example.test`), chapterId: mine, status: "ACTIVE", activatedAt: new Date("2026-11-20"), ...over } });
async function episode(n: number, date: string, complete: boolean) {
  const e = await db.osfEpisodes.create({ data: { episode_number: n, title: `Talk ${n}`, event_date: new Date(`${date}T00:00:00Z`), event_time: "7:00 PM - 8:00 PM" } });
  if (complete) await db.osfAttendanceSyncs.create({ data: { episode_id: e.id, meeting_uuid: `u${n}`, source: "test", report_complete: true } });
  return e;
}
async function attend(email: string, ep: { id: number }, seconds: number) {
  const c = (await db.osfStudents.findFirst({ where: { email } })) ?? (await db.osfStudents.create({ data: { email, full_name: email } }));
  const r = await db.osfEpisodeRegistrations.create({ data: { student_id: c.id, episode_id: ep.id } });
  if (seconds) await db.osfAttendanceParticipants.create({ data: { id: `p-${r.id}`, registration_id: r.id, episode_id: ep.id, join_time: new Date("2026-11-27T13:30:00Z"), leave_time: new Date(Date.parse("2026-11-27T13:30:00Z") + seconds * 1000), duration_seconds: seconds, name: "x", email } });
}

beforeEach(async () => {
  await resetData();
  for (const t of [db.osfAttendanceParticipants, db.osfEpisodeRegistrations, db.osfAttendanceSyncs, db.osfEpisodes, db.osfStudents]) await (t as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
  await db.certificate.deleteMany(); await db.memberSession.deleteMany(); await db.invite.deleteMany(); await db.identityLink.deleteMany(); await db.emailMessage.deleteMany(); await db.member.deleteMany();
  await db.chapter.deleteMany({ where: { kind: "COLLEGE" } });
  mine = (await db.chapter.create({ data: { name: "Mine College", seats: 10, startsOn: new Date("2026-11-01"), endsOn: new Date("2027-10-30") } })).id;
  other = (await db.chapter.create({ data: { name: "Other College", seats: 10, startsOn: new Date("2026-11-01"), endsOn: new Date("2027-10-30") } })).id;
  const a = (await makeAdmin("COLLEGE_ADMIN")).admin; const b = (await makeAdmin("COLLEGE_ADMIN")).admin;
  await db.chapterAdmin.create({ data: { adminUserId: a.id, chapterId: mine } });
  await db.chapterAdmin.create({ data: { adminUserId: b.id, chapterId: other } });
  admin = asSession(a); otherAdmin = asSession(b);
});

describe("College Sessions (boards 91, 92)", () => {
  it("CSN-01 each session shows Present, Partial, Absent and Pending for the admin's own students only", async () => {
    await member("1"); await member("2"); await member("3"); await member("9", { chapterId: other });
    const held = await episode(1, "2026-11-27", true), waiting = await episode(2, "2026-12-04", false), future = await episode(3, "2026-12-18", false);
    await attend("s1@example.test", held, 52 * 60); await attend("s2@example.test", held, 24 * 60); // s3 never joined, s9 is another college
    await attend("s9@example.test", held, 60 * 60);
    const v = await listCollegeSessions(admin, {}, NOW);
    const by = new Map(v.rows.map((r) => [r.id, r]));
    expect(by.get(held.id)?.counts).toEqual({ present: 1, partial: 1, absent: 1, pending: 0 });
    expect(by.get(held.id)?.kind).toBe("held");
    expect(by.get(waiting.id)).toMatchObject({ kind: "pending", counts: { present: 0, partial: 0, absent: 0, pending: 3 } }); // report not in: all Pending, nobody Absent
    expect(by.get(future.id)).toMatchObject({ kind: "upcoming", counts: null });
    expect(v.rows.map((r) => r.id)).toEqual([future.id, waiting.id, held.id]); // newest first
    expect((await listCollegeSessions(otherAdmin, {}, NOW)).rows.find((r) => r.id === held.id)?.counts).toEqual({ present: 1, partial: 0, absent: 0, pending: 0 });
  });

  it("CSN-02 a session whose Zoom report is not in shows every student Pending, even with partial data", async () => {
    await member("1"); await member("2");
    const waiting = await episode(2, "2026-12-04", false);
    await attend("s1@example.test", waiting, 40 * 60);
    const d = await getCollegeSession(admin, waiting.id, {}, NOW);
    expect(d.kind).toBe("pending");
    expect(d.rows.map((r) => r.status)).toEqual(["pending", "pending"]);
    expect(d.counts).toEqual({ present: 0, partial: 0, absent: 0, pending: 2 });
  });

  it("CSN-03 detail rows: status, time in session, certificate, search and status filter; other-chapter students never appear", async () => {
    const a = await member("1", { name: "Meena Ramesh" }); await member("2", { name: "Arun K." }); await member("9", { chapterId: other, name: "Outsider" });
    const held = await episode(1, "2026-11-27", true);
    await attend("s1@example.test", held, 52 * 60 + 10); await attend("s2@example.test", held, 24 * 60 + 40); await attend("s9@example.test", held, 3000);
    await db.certificate.create({ data: { certificateId: "OSF-TEST-0001-0001", memberId: a.id, episodeId: held.id, episodeNumber: 1, recipientName: "Meena Ramesh", certificateTitle: "Talk 1", sessionDate: new Date("2026-11-27"), seconds: 3130 } });
    const d = await getCollegeSession(admin, held.id, {}, NOW);
    expect(d.rows.map((r) => [r.name, r.status, minutesLabel(r.seconds), r.certificateId])).toEqual([["Arun K.", "partial", "24 min 40 s", null], ["Meena Ramesh", "present", "52 min 10 s", "OSF-TEST-0001-0001"]]);
    expect(d.counts).toEqual({ present: 1, partial: 1, absent: 0, pending: 0 });
    expect((await getCollegeSession(admin, held.id, { q: "mee" }, NOW)).rows.map((r) => r.name)).toEqual(["Meena Ramesh"]);
    expect((await getCollegeSession(admin, held.id, { status: "partial" }, NOW)).total).toBe(1);
    expect(minutesLabel(4 * 60 + 12)).toBe("4 min 12 s");
  });

  it("CSN-04 upcoming sessions, sessions before the chapter start and Super Admin are refused", async () => {
    await member("1");
    const future = await episode(3, "2026-12-18", false), old = await episode(4, "2026-10-02", true);
    await expect(getCollegeSession(admin, future.id, {}, NOW)).rejects.toMatchObject({ status: 404 });
    await expect(getCollegeSession(admin, old.id, {}, NOW)).rejects.toMatchObject({ status: 404 });
    await expect(getCollegeSession(admin, 999999, {}, NOW)).rejects.toMatchObject({ status: 404 });
    const su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
    await expect(listCollegeSessions(su)).rejects.toMatchObject({ status: 403 });
    await expect(collegeSessionCsv(su, 1, meta)).rejects.toMatchObject({ status: 403 });
  });

  it("CSN-05 CSV: own students only, emails included, formula cells escaped, logged and watermarked", async () => {
    await member("1", { name: "=HYPERLINK()" }); await member("9", { chapterId: other });
    const held = await episode(1, "2026-11-27", true);
    await attend("s1@example.test", held, 45 * 60); await attend("s9@example.test", held, 45 * 60);
    const one = await collegeSessionCsv(admin, held.id, meta, new Date(NOW));
    expect(one).toContain("s1@example.test");
    expect(one).not.toContain("s9@example.test");
    expect(one).toContain("'=HYPERLINK()");
    expect(one).toMatch(/Exported by .* for Mine College on .* IST/);
    const all = await collegeSessionsCsv(admin, meta, new Date(NOW));
    expect(all).toContain("Present");
    expect(all).toMatch(/Exported by/);
    const logs = await db.auditLog.findMany({ where: { action: "college.export", actorId: admin.id } });
    expect(logs.map((l) => (l.after as { what: string }).what).sort()).toEqual(["session", "sessions"]);
  });
});
