import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { averagePresent, collegeOverview } from "@/server/college-overview";
import { collegeSessionsCsv } from "@/server/college-sessions";
import { normaliseEmail } from "@/server/identity/resolve";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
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
  await db.osfAttendanceParticipants.create({ data: { id: `p-${r.id}`, registration_id: r.id, episode_id: ep.id, join_time: new Date("2026-11-27T13:30:00Z"), leave_time: new Date(Date.parse("2026-11-27T13:30:00Z") + seconds * 1000), duration_seconds: seconds, name: "x", email } });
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

describe("College Overview and Reports (boards 19, 21)", () => {
  it("CSO-01 chapter-only numbers: seats, pending invites, flags, week, last sessions", async () => {
    await member("1"); await member("2"); await member("3", { status: "INVITED", activatedAt: null }); await member("4", { status: "DEACTIVATED" }); await member("9", { chapterId: other });
    const e1 = await episode(1, "2026-11-20", true), e2 = await episode(2, "2026-11-27", true), e3 = await episode(3, "2026-12-04", false);
    await attend("s1@example.test", e1, 50 * 60); await attend("s1@example.test", e2, 50 * 60); await attend("s9@example.test", e2, 50 * 60);
    const o = await collegeOverview(admin, NOW);
    expect(o).toMatchObject({ chapterName: "Mine College", endsOn: "2027-10-30", week: 6, flagged: 0, invitesPending: 1 });
    expect(o.seats).toEqual({ used: 3, total: 10, free: 7 }); // deactivated seats are free again
    expect(o.lastSessions.map((r) => r.id)).toEqual([e3.id, e2.id, e1.id]);
    expect(o.lastSessions[0]).toMatchObject({ kind: "pending", counts: { present: 0, partial: 0, absent: 0, pending: 2 } });
    expect((await collegeOverview(otherAdmin, NOW)).seats.used).toBe(1);
  });

  it("CSO-02 average attendance is the mean Present share of the last 4 held sessions; missing reports are not counted", async () => {
    await member("1"); await member("2");
    const days = ["2026-11-06", "2026-11-13", "2026-11-20", "2026-11-27", "2026-12-04", "2026-12-09"];
    const eps = [];
    for (const [i, d] of days.entries()) eps.push(await episode(i + 1, d, i < 5)); // the sixth has no report yet
    await attend("s1@example.test", eps[0]!, 50 * 60); // the oldest held session is outside the last 4
    for (const e of eps.slice(1, 5)) await attend("s1@example.test", e, 50 * 60);
    await attend("s2@example.test", eps[4]!, 50 * 60);
    const o = await collegeOverview(admin, NOW);
    expect(o.attendance).toEqual({ percent: 63, sessions: 4 }); // (50 + 50 + 50 + 100) / 4 = 62.5
  });

  it("CSO-03 averagePresent: no held sessions or no students gives no percentage", () => {
    expect(averagePresent([], 5)).toEqual({ percent: null, sessions: 0 });
    const held = [{ id: 1, title: "t", date: "2026-11-27", kind: "held" as const, counts: { present: 3, partial: 0, absent: 1, pending: 0 } }];
    expect(averagePresent(held, 0)).toEqual({ percent: null, sessions: 1 });
    expect(averagePresent(held, 4)).toEqual({ percent: 75, sessions: 1 });
  });

  it("CSO-04 Reports CSV: past sessions only, own students, logged and watermarked", async () => {
    await member("1"); await member("9", { chapterId: other });
    await episode(1, "2026-11-27", true); await episode(2, "2099-12-04", false);
    const all = await collegeSessionsCsv(admin, {}, new Date(NOW));
    const past = await collegeSessionsCsv(admin, {}, new Date(NOW), { pastOnly: true });
    expect(all).toContain("Upcoming");
    expect(past).not.toContain("Upcoming");
    expect(past).toMatch(/Exported by .* for Mine College/);
    expect((await db.auditLog.findMany({ where: { action: "college.export" } })).map((l) => (l.after as { what: string }).what).sort()).toEqual(["reports", "sessions"]);
  });
});
