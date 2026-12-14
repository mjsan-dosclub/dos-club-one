import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { ensureStudentForMember } from "@/server/member-student";
import { mobileSkills } from "@/server/mobile/skills";
import { GET as skillsGET } from "@/app/api/mobile/skills/route";
import { resetData } from "../helpers";

// Boards M14 to M17 (Skills), DC-300. The phone reads the same data as the web pages; edits stay on the website.
const NOW = new Date("2026-12-03T10:00:00Z");
let degreeId = "", departmentId = "";
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const mk = (tag: string, over: Record<string, unknown> = {}) =>
  db.member.create({ data: { name: `Msk ${tag}`, email: `msk-${tag}@example.test`, emailKey: `msk-${tag}@example.test`, status: "ACTIVE", mobile: "9000050001", yearOfStudy: "2nd year", college: "Sample College", courseStartYear: 2025, passOutYear: 2029, degreeId, departmentId, registeredAt: new Date("2026-11-01"), ...over } });
const wipe = async () => {
  await db.internshipProgram.deleteMany({ where: { code: { startsWith: "MSK-" } } });
  await db.member.deleteMany({ where: { emailKey: { startsWith: "msk-" } } });
};

beforeEach(async () => {
  await resetData();
  await wipe();
  degreeId = (await db.degree.upsert({ where: { nameKey: "b.e." }, create: { name: "B.E.", nameKey: "b.e.", level: "UG" }, update: { isActive: true } })).id;
  departmentId = (await db.department.upsert({ where: { nameKey: "computer science" }, create: { name: "Computer Science", nameKey: "computer science" }, update: { isActive: true } })).id;
});
afterAll(wipe);

describe("mobile skills", () => {
  it("is null until the first-time profile is finished", async () => {
    const m = await mk("a", { registeredAt: null });
    expect(await mobileSkills(m.id, NOW)).toBeNull();
    expect((await skillsGET(new Request("http://localhost/api/mobile/skills", { headers: await bearer(m.id) }))).status).toBe(404);
    expect((await skillsGET(new Request("http://localhost/api/mobile/skills"))).status).toBe(401);
  });

  it("shows readiness, gaps, the nine profile rows and my skills for a target role", async () => {
    const m = await mk("b");
    const studentId = await ensureStudentForMember(m.id);
    const role = await db.ontRole.findFirstOrThrow({ where: { isActive: true, skills: { some: {} } }, include: { skills: true } });
    const [first] = role.skills;
    await db.student.update({ where: { id: studentId }, data: { targetRoleId: role.id } });
    await db.studentSkill.create({ data: { studentId, skillCode: first.skillCode, selfLevel: first.level } });
    await db.studentTool.create({ data: { studentId, name: "Git", nameKey: "git" } });
    const s = (await mobileSkills(m.id, NOW))!;
    expect(s.target).toMatchObject({ name: role.name, total: role.skills.length });
    expect(s.target!.met).toBeGreaterThanOrEqual(1);
    expect(s.target!.percent).toBe(Math.round((s.target!.met / role.skills.length) * 100));
    expect(s.career.gaps).toHaveLength(s.target!.gaps);
    expect(s.mySkills).toHaveLength(role.skills.length);
    expect(s.mySkills.filter((k) => k.level !== null).length).toBeGreaterThanOrEqual(1);
    expect(s.sections.map((r) => r.id)).toEqual(["personal", "about", "education", "skills", "projects", "internships", "certifications", "accomplishments", "tools", "resume"]);
    expect(s.sections.find((r) => r.id === "tools")!.count).toBe(1);
    expect(s.sections.find((r) => r.id === "resume")!.percent).toBe(0);
    expect(s.completeness).toBeGreaterThanOrEqual(0);
  });

  it("has no target role card when none is chosen; nudges split into new roles and suggestions", async () => {
    const m = await mk("c");
    await db.nudge.create({ data: { memberId: m.id, kind: "NEW_ROLE", key: "k1", title: "New role", body: "b", href: "/x" } });
    await db.nudge.create({ data: { memberId: m.id, kind: "PROJECT_ADDED", key: "k2", title: "SQL", body: "Your project maps to this skill", href: "/x" } });
    const s = (await mobileSkills(m.id, NOW))!;
    expect(s.target).toBeNull();
    expect(s.newRoles).toBe(1);
    expect(s.suggested.map((n) => n.title)).toContain("SQL");
    expect(s.suggested.map((n) => n.title)).not.toContain("New role");
  });

  it("lists the assigned internship with its weekly report states", async () => {
    const m = await mk("d");
    const studentId = await ensureStudentForMember(m.id);
    const p = await db.internshipProgram.create({ data: { code: "MSK-001", companyName: "Sample Company", mentorName: "Sample Mentor", title: "Data Analyst Intern", description: "d", country: "India", workMode: "REMOTE", seats: 5, durationValue: 12, durationUnit: "WEEKS", startDate: new Date(new Date(Date.now() - 15 * 86_400_000).toISOString().slice(0, 10)), status: "ONGOING" } });
    const a = await db.internshipAssignment.create({ data: { programId: p.id, studentId } });
    await db.weeklyReport.create({ data: { assignmentId: a.id, weekNo: 1, status: "ACCEPTED", fileName: "w1.pdf", fileType: "pdf", sizeBytes: 10, data: Buffer.from("x"), reviewNote: "Good" } });
    const s = (await mobileSkills(m.id, NOW))!;
    expect(s.internships).toHaveLength(1);
    expect(s.internships[0]).toMatchObject({ title: "Data Analyst Intern", company: "Sample Company", mentor: "Sample Mentor", weeks: 12, week: 3 });
    expect(s.internships[0].weeklyReports.map((w) => w.weekNo)).toEqual([3, 2, 1]);
    expect(s.internships[0].weeklyReports.every((w) => ["accepted", "submitted", "revision", "missing", "upcoming"].includes(w.state))).toBe(true);
  });
});
