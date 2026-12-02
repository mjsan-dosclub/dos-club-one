import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { ensureStudentForMember } from "@/server/member-student";
import { countOpenNudges, dismissAllNudges, dismissNudge, ensureNudges, listAllNudges, listNudges } from "@/server/nudges";
import { resetData } from "../helpers";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-10T10:00:00Z");
let degreeId = "";
let departmentId = "";
let n = 0;
const madeRoles: string[] = [];

async function student(over: Record<string, unknown> = {}) {
  n++;
  const email = `nudge${n}@college.example.test`;
  const m = await db.member.create({
    data: { name: `Nudge ${n}`, email, emailKey: normaliseEmail(email), status: "ACTIVE", mobile: `90000${20000 + n}`, yearOfStudy: "2nd year", college: "Sample College", courseStartYear: 2025, passOutYear: 2029, degreeId, departmentId, registeredAt: new Date(NOW - 8 * DAY), ...over },
  });
  const studentId = await ensureStudentForMember(m.id);
  return { m, studentId };
}
const titles = async (memberId: string) => (await listNudges(memberId, NOW)).map((x) => x.title);

beforeEach(async () => {
  await resetData();
  await db.nudge.deleteMany();
  await db.member.deleteMany();
  degreeId = (await db.degree.upsert({ where: { nameKey: "b.e." }, create: { name: "B.E.", nameKey: "b.e.", level: "UG" }, update: { isActive: true } })).id;
  departmentId = (await db.department.upsert({ where: { nameKey: "computer science" }, create: { name: "Computer Science", nameKey: "computer science" }, update: { isActive: true } })).id;
  if (!(await db.studentStatus.findFirst({ where: { isDefault: true } }))) await db.studentStatus.create({ data: { name: "Active", nameKey: "active-test", isDefault: true } });
});
afterEach(async () => {
  if (madeRoles.length) await db.ontRole.deleteMany({ where: { id: { in: madeRoles.splice(0) } } });
});

describe("student nudges (N06, DC-074)", () => {
  it("NUD01 one reminder after 7 days of an incomplete profile; not before; never again once dismissed", async () => {
    const early = await student({ registeredAt: new Date(NOW - 3 * DAY) });
    expect(await titles(early.m.id)).toEqual([]);
    const late = await student();
    expect(await titles(late.m.id)).toEqual(["Finish your profile"]);
    expect(await titles(late.m.id)).toEqual(["Finish your profile"]); // running again adds nothing
    expect(await db.nudge.count({ where: { memberId: late.m.id } })).toBe(1);
    const [row] = await listNudges(late.m.id, NOW);
    await dismissNudge(late.m.id, row!.id);
    expect(await titles(late.m.id)).toEqual([]);
    await ensureNudges(late.m.id, NOW + 30 * DAY);
    expect(await titles(late.m.id)).toEqual([]);
  });

  it("NUD02 a project added recently suggests rating its mapped skills, once; an old project does not", async () => {
    const s = await student({ registeredAt: new Date(NOW - 2 * DAY) });
    const skill = await db.ontSkill.findFirstOrThrow({ where: { isActive: true } });
    await db.studentProject.create({ data: { studentId: s.studentId, title: "Voice app", description: "d", skillCodes: [skill.code], createdAt: new Date(NOW - 1 * DAY) } });
    await db.studentProject.create({ data: { studentId: s.studentId, title: "Old app", description: "d", skillCodes: [skill.code], createdAt: new Date(NOW - 40 * DAY) } });
    const first = await listNudges(s.m.id, NOW);
    expect(first.map((x) => x.title)).toEqual(["You added Voice app"]);
    expect(first[0]!.body).toContain(skill.name);
    expect((await listNudges(s.m.id, NOW)).length).toBe(1);
  });

  it("NUD03 an internship added recently suggests adding or rating skills", async () => {
    const s = await student({ registeredAt: new Date(NOW - 2 * DAY) });
    await db.studentInternship.create({ data: { studentId: s.studentId, organisation: "Acme", role: "Intern", startMonth: "2026-11", description: "d", skillCodes: [], createdAt: new Date(NOW - DAY) } });
    const rows = await listNudges(s.m.id, NOW);
    expect(rows.map((x) => x.title)).toEqual(["You added Intern at Acme"]);
    expect(rows[0]!.body).toMatch(/Add the skills/);
  });

  it("NUD04 a role added after the student joined is a nudge; a role from before is not", async () => {
    const s = await student({ registeredAt: new Date(NOW - 2 * DAY) });
    const base = await db.ontRole.findFirstOrThrow();
    const fresh = await db.ontRole.create({ data: { name: "Nudge Test Role", categoryId: base.categoryId, track: base.track, levelMin: 1, levelMax: 5 } });
    madeRoles.push(fresh.id);
    expect(await titles(s.m.id)).toEqual(["New role: Nudge Test Role"]);
    const joinedLater = await student({ registeredAt: new Date(NOW - 2 * DAY), createdAt: new Date(Date.now() + 60_000) });
    expect(await titles(joinedLater.m.id)).toEqual([]);
  });

  it("NUD05 a new skill on the target role is a nudge; the skills known when the role was chosen are not", async () => {
    const s = await student({ registeredAt: new Date(NOW - 2 * DAY) });
    const role = await db.ontRole.findFirstOrThrow({ where: { isActive: true, skills: { some: {} } }, include: { skills: true } });
    await db.student.update({ where: { id: s.studentId }, data: { targetRoleId: role.id } });
    expect((await titles(s.m.id)).filter((t) => t.startsWith("New skill"))).toEqual([]); // baseline only
    const extra = await db.ontSkill.findFirstOrThrow({ where: { isActive: true, code: { notIn: role.skills.map((k) => k.skillCode) } } });
    await db.ontRoleSkill.create({ data: { roleId: role.id, skillCode: extra.code, level: 2 } });
    try {
      const rows = (await listNudges(s.m.id, NOW)).filter((x) => x.kind === "ROLE_SKILLS");
      expect(rows.length).toBe(1);
      expect(rows[0]!.body).toContain(extra.name);
      expect((await listNudges(s.m.id, NOW)).filter((x) => x.kind === "ROLE_SKILLS").length).toBe(1);
    } finally {
      await db.ontRoleSkill.delete({ where: { roleId_skillCode: { roleId: role.id, skillCode: extra.code } } });
    }
  });

  it("NUD06 a finished Friday session the student attended is a nudge; one they missed is not", async () => {
    const s = await student({ registeredAt: new Date(NOW - 2 * DAY) });
    const contact = await db.osfStudents.create({ data: { email: s.m.email, full_name: s.m.name } });
    const mk = (num: number, day: string) => db.osfEpisodes.create({ data: { episode_number: num, title: `Episode ${num}`, event_date: new Date(`${day}T00:00:00Z`), event_time: "7:00 PM - 8:00 PM", is_active: true } });
    const attended = await mk(41, "2026-12-04");
    const missed = await mk(42, "2026-12-03");
    for (const e of [attended, missed]) {
      const reg = await db.osfEpisodeRegistrations.create({ data: { student_id: contact.id, episode_id: e.id } });
      await db.osfAttendanceSyncs.create({ data: { episode_id: e.id, meeting_uuid: `u${e.id}`, source: "zoom", report_complete: true } });
      if (e.id === attended.id) await db.osfAttendanceParticipants.create({ data: { id: `p-nud-${e.id}`, episode_id: e.id, registration_id: reg.id, join_time: new Date("2026-12-04T13:30:00Z"), leave_time: new Date("2026-12-04T14:22:00Z"), duration_seconds: 52 * 60, name: "x", match_method: "email" } as never });
    }
    expect((await titles(s.m.id)).filter((t) => t.startsWith("You attended"))).toEqual(["You attended Episode 41"]);
  });

  it("NUD07 a student can dismiss only their own nudge", async () => {
    const a = await student();
    const b = await student();
    const [row] = await listNudges(a.m.id, NOW);
    await expect(dismissNudge(b.m.id, row!.id)).rejects.toThrow(/not found/i);
    await dismissNudge(a.m.id, row!.id);
    await expect(dismissNudge(a.m.id, row!.id)).rejects.toThrow(/not found/i);
  });

  it("NUD08 a member with no Skills record or a deactivated one gets nothing and nothing breaks", async () => {
    const plain = await db.member.create({ data: { name: "P", email: "p@college.example.test", emailKey: normaliseEmail("p@college.example.test"), registeredAt: new Date(NOW - 9 * DAY) } });
    expect(await listNudges(plain.id, NOW)).toEqual([]);
    const gone = await student();
    await db.member.update({ where: { id: gone.m.id }, data: { status: "DEACTIVATED" } });
    expect(await listNudges(gone.m.id, NOW)).toEqual([]);
  });

  it("NUD09 clear all clears only the student's own open nudges; the page lists open ones first and cleared ones after; the bell count follows", async () => {
    const a = await student();
    const b = await student();
    await ensureNudges(a.m.id, NOW); await ensureNudges(b.m.id, NOW);
    expect(await countOpenNudges(a.m.id)).toBe(1);
    expect(await dismissAllNudges(a.m.id)).toBe(1);
    expect(await countOpenNudges(a.m.id)).toBe(0);
    expect(await countOpenNudges(b.m.id)).toBe(1); // someone else's is untouched
    expect(await dismissAllNudges(a.m.id)).toBe(0);
    const all = await listAllNudges(a.m.id);
    expect(all.open).toEqual([]);
    expect(all.cleared.map((x) => x.title)).toEqual(["Finish your profile"]);
    expect((await listAllNudges(b.m.id)).open.length).toBe(1);
  });
});
