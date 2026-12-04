import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { collegeStudentsCsv, deactivateStudents, getCollegeStudent, listCollegeStudents, reactivateStudent, typedWords } from "@/server/college-students";
import { normaliseEmail } from "@/server/identity/resolve";
import type { SessionAdmin } from "@/server/auth/session";
import { HttpError } from "@/server/http";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
const meta = {};
let admin: SessionAdmin, mine: string, other: string, otherAdmin: SessionAdmin;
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

describe("College Students (boards 89, 90)", () => {
  it("CST-01 lists only the admin's own chapter, with status counts and search", async () => {
    await member("1"); await member("2", { status: "INVITED", activatedAt: null }); await member("3", { status: "DEACTIVATED" });
    await member("9", { chapterId: other });
    const all = await listCollegeStudents(admin, {}, NOW);
    expect(all.rows.map((r) => r.email).sort()).toEqual(["s1@example.test", "s2@example.test", "s3@example.test"]);
    expect(all.counts).toMatchObject({ all: 3, active: 1, invited: 1, deactivated: 1, flagged: 0 });
    expect((await listCollegeStudents(admin, { q: "S2" }, NOW)).rows.map((r) => r.email)).toEqual(["s2@example.test"]);
    expect((await listCollegeStudents(admin, { status: "deactivated" }, NOW)).total).toBe(1);
    expect((await listCollegeStudents(otherAdmin, {}, NOW)).rows.map((r) => r.email)).toEqual(["s9@example.test"]);
  });

  it("CST-02 shows 20 at a time and Load 20 more widens the window", async () => {
    for (let i = 10; i < 35; i++) await member(String(i));
    const a = await listCollegeStudents(admin, {}, NOW);
    expect([a.rows.length, a.total]).toEqual([20, 25]);
    expect((await listCollegeStudents(admin, { n: 40 }, NOW)).rows).toHaveLength(25);
  });

  it("CST-03 attendance: Present from 30 min, Partial 10 to 29; a session with no report is Pending and not counted as held", async () => {
    await member("1"); await member("2");
    const e1 = await episode(1, "2026-11-27", true), e2 = await episode(2, "2026-12-04", true), e3 = await episode(3, "2026-12-04", false);
    await attend("s1@example.test", e1, 52 * 60); await attend("s1@example.test", e2, 25 * 60); await attend("s1@example.test", e3, 0);
    const r = (await listCollegeStudents(admin, {}, NOW)).rows;
    const s1 = r.find((x) => x.email === "s1@example.test")!, s2 = r.find((x) => x.email === "s2@example.test")!;
    expect([s1.attended, s1.held, s1.percent]).toEqual([1, 2, 50]);
    expect([s2.attended, s2.percent]).toEqual([0, 0]); // never registered, report in: Absent
    const d = await getCollegeStudent(admin, s1.id, new Date(NOW));
    expect(d.attendance.map((a) => a.status)).toEqual(["not_synced", "partial", "present"]); // Pending never Absent
  });

  it("CST-04 a student id from another chapter is refused (panel, deactivate, reactivate, export)", async () => {
    const foreign = await member("9", { chapterId: other });
    const mineStu = await member("1");
    await expect(getCollegeStudent(admin, foreign.id)).rejects.toMatchObject({ status: 404 });
    await expect(deactivateStudents(admin, [foreign.id], undefined, meta)).rejects.toMatchObject({ status: 404 });
    await expect(deactivateStudents(admin, [mineStu.id, foreign.id], undefined, meta)).rejects.toBeInstanceOf(HttpError);
    expect((await db.member.findUniqueOrThrow({ where: { id: mineStu.id } })).status).toBe("ACTIVE"); // nothing changed
    await expect(reactivateStudent(admin, foreign.id, meta)).rejects.toMatchObject({ status: 404 });
    await expect(collegeStudentsCsv(admin, {}, [foreign.id], meta)).rejects.toMatchObject({ status: 404 });
  });

  it("CST-05 deactivating one student is a simple confirm; more than 5 needs the exact typed words and is audited for Super Admin", async () => {
    const ids: string[] = [];
    for (let i = 10; i < 18; i++) ids.push((await member(String(i))).id);
    expect((await deactivateStudents(admin, [ids[0]!], undefined, meta)).count).toBe(1);
    const six = ids.slice(1, 7);
    await expect(deactivateStudents(admin, six, undefined, meta)).rejects.toMatchObject({ status: 422 });
    await expect(deactivateStudents(admin, six, "DEACTIVATE 5", meta)).rejects.toMatchObject({ status: 422 });
    const r = await deactivateStudents(admin, six, typedWords(6), meta);
    expect(r).toEqual({ count: 6, superAdminAlerted: true });
    expect(await db.member.count({ where: { chapterId: mine, status: "DEACTIVATED" } })).toBe(7);
    expect(await db.auditLog.count({ where: { action: "college.deactivate_bulk", entityId: mine } })).toBe(1);
    expect(await db.auditLog.count({ where: { action: "college.deactivate_bulk" } })).toBe(1);
    const five = await member("40"), five2 = await member("41");
    await deactivateStudents(admin, [five.id, five2.id], undefined, meta); // 5 or fewer: no typed words
  });

  it("CST-06 reactivation needs a free seat in the same term and does not move the term", async () => {
    await db.chapter.update({ where: { id: mine }, data: { seats: 2 } });
    const a = await member("1"), b = await member("2"), c = await member("3");
    await deactivateStudents(admin, [a.id], undefined, meta);
    // b and c fill both seats
    await expect(reactivateStudent(admin, a.id, meta)).rejects.toMatchObject({ status: 409 });
    expect((await getCollegeStudent(admin, a.id)).canReactivate).toBe(false);
    await deactivateStudents(admin, [c.id], undefined, meta);
    const before = await db.chapter.findUniqueOrThrow({ where: { id: mine } });
    await reactivateStudent(admin, a.id, meta);
    expect((await db.member.findUniqueOrThrow({ where: { id: a.id } })).status).toBe("ACTIVE");
    expect((await db.chapter.findUniqueOrThrow({ where: { id: mine } })).endsOn).toEqual(before.endsOn);
    expect(b.id).toBeTruthy();
  });

  it("CST-07 CSV: own chapter only, includes emails, escapes = + - @ cells, is logged and watermarked", async () => {
    await member("1", { name: "=cmd()" }); await member("9", { chapterId: other });
    const csv = await collegeStudentsCsv(admin, {}, undefined, meta, new Date(NOW));
    expect(csv).toContain("s1@example.test");
    expect(csv).not.toContain("s9@example.test");
    expect(csv).toContain("'=cmd()");
    expect(csv).toMatch(/Exported by .* for Mine College on .* IST/);
    const log = await db.auditLog.findFirstOrThrow({ where: { action: "college.export" } });
    expect(log.actorId).toBe(admin.id);
  });

  it("CST-08 the panel shows no phone or private fields and only a college admin of that chapter can read it", async () => {
    const m = await member("1", { mobile: "9000012345" });
    const d = await getCollegeStudent(admin, m.id);
    expect(JSON.stringify(d)).not.toContain("9000012345");
    await expect(getCollegeStudent(otherAdmin, m.id)).rejects.toMatchObject({ status: 404 });
    const su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
    await expect(listCollegeStudents(su)).rejects.toMatchObject({ status: 403 });
  });
});
