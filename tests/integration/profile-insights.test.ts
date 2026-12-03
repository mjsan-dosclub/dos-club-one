import { beforeEach, afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { PUT as targetRolePUT } from "@/app/api/student/me/target-role/route";
import { PUT as skillsPUT } from "@/app/api/student/me/skills/route";
import { PUT as linksPUT } from "@/app/api/student/me/links/route";
import { POST as projectsPOST } from "@/app/api/student/me/projects/route";
import { DELETE as projectDELETE, PUT as projectPUT } from "@/app/api/student/me/projects/[id]/route";
import { GET as profileGET } from "@/app/api/student/me/profile/route";
import { PUT as verifyPUT } from "@/app/api/students/[id]/skills/route";
import { POST as readyExportPOST } from "@/app/api/insights/ready-export/route";
import { getProfile } from "@/server/profile";
import { insights, readyList } from "@/server/insights";
import { bulkStudents, call, resetData, studentCookie, resetOntology, seedMasters, signedIn, type Masters } from "../helpers";

let m: Masters;
let ids: string[];

async function roleByName(name: string) {
  return db.ontRole.findFirstOrThrow({ where: { name }, include: { skills: true } });
}

describe("Profile and insights", () => {
  beforeEach(async () => {
    await resetData();
    m = await seedMasters();
    await bulkStudents(m, 6, (i) => ({ institutionId: i < 4 ? m.inst.id : m.inst2.id }));
    ids = (await db.student.findMany({ orderBy: { studentCode: "asc" }, select: { id: true } })).map((s) => s.id);
  });
  afterAll(resetOntology);

  // ── PRF ──
  it("PRF-02 student sets an active target role; retired or unknown roles are rejected; audited", async () => {
    const c = await studentCookie(ids[0]!);
    const ea = await roleByName("Enterprise Architect");
    expect((await call(targetRolePUT, { method: "PUT", body: { roleId: ea.id }, cookie: c })).status).toBe(200);
    expect((await db.student.findUniqueOrThrow({ where: { id: ids[0] } })).targetRoleId).toBe(ea.id);
    await db.ontRole.update({ where: { id: ea.id }, data: { isActive: false } });
    expect((await call(targetRolePUT, { method: "PUT", body: { roleId: ea.id }, cookie: c })).status).toBe(400);
    await db.ontRole.update({ where: { id: ea.id }, data: { isActive: true } });
    expect((await call(targetRolePUT, { method: "PUT", body: { roleId: "00000000-0000-4000-8000-000000000000" }, cookie: c })).status).toBe(400);
    expect(await db.auditLog.count({ where: { action: "profile.target_role", entityId: ids[0] } })).toBe(1);
  });

  it("PRF-03 self-ratings 0–6 save; bad level / unknown / retired skills rejected; verified untouched", async () => {
    const c = await studentCookie(ids[0]!);
    await db.studentSkill.create({ data: { studentId: ids[0]!, skillCode: "ARCH", selfLevel: 1, verifiedLevel: 3 } });
    expect((await call(skillsPUT, { method: "PUT", body: { ratings: [{ code: "arch", level: 5 }, { code: "STPL", level: 0 }] }, cookie: c })).status).toBe(200);
    const arch = await db.studentSkill.findUniqueOrThrow({ where: { studentId_skillCode: { studentId: ids[0]!, skillCode: "ARCH" } } });
    expect([arch.selfLevel, arch.verifiedLevel]).toEqual([5, 3]);
    expect((await call(skillsPUT, { method: "PUT", body: { ratings: [{ code: "ARCH", level: 7 }] }, cookie: c })).status).toBe(400);
    expect((await call(skillsPUT, { method: "PUT", body: { ratings: [{ code: "NOPE", level: 2 }] }, cookie: c })).status).toBe(400);
    await db.ontSkill.update({ where: { code: "IRMG" }, data: { isActive: false } });
    expect((await call(skillsPUT, { method: "PUT", body: { ratings: [{ code: "IRMG", level: 2 }] }, cookie: c })).status).toBe(400);
    await db.ontSkill.update({ where: { code: "IRMG" }, data: { isActive: true } });
  });

  it("PRF-04 admin verified level wins in the gap and can be cleared; Viewer 403; student 401", async () => {
    const ea = await roleByName("Enterprise Architect");
    await db.student.update({ where: { id: ids[0] }, data: { targetRoleId: ea.id } });
    await db.studentSkill.createMany({ data: ea.skills.map((s) => ({ studentId: ids[0]!, skillCode: s.skillCode, selfLevel: s.level })) });
    expect((await getProfile(ids[0]!)).gap.readiness).toBe("ready");
    const ad = await signedIn("ADMIN");
    expect((await call(verifyPUT, { method: "PUT", body: { ratings: [{ code: "ARCH", verifiedLevel: 2 }] }, cookie: ad.cookie, params: { id: ids[0]! } })).status).toBe(200);
    const p = await getProfile(ids[0]!);
    expect(p.gap.rows.find((r) => r.code === "ARCH")).toMatchObject({ current: 2, source: "verified", met: false });
    expect(p.gap.readiness).toBe("nearly"); // 4 of 5
    expect((await call(verifyPUT, { method: "PUT", body: { ratings: [{ code: "ARCH", verifiedLevel: null }] }, cookie: ad.cookie, params: { id: ids[0]! } })).status).toBe(200);
    expect((await getProfile(ids[0]!)).gap.readiness).toBe("ready");
    const vw = await signedIn("VIEWER");
    expect((await call(verifyPUT, { method: "PUT", body: { ratings: [{ code: "ARCH", verifiedLevel: 4 }] }, cookie: vw.cookie, params: { id: ids[0]! } })).status).toBe(403);
    const sc = await studentCookie(ids[1]!);
    expect((await call(verifyPUT, { method: "PUT", body: { ratings: [{ code: "ARCH", verifiedLevel: 6 }] }, cookie: sc, params: { id: ids[1]! } })).status).toBe(401);
  });

  it("PRF-05 projects: own only, max 10, http(s) links, active skills", async () => {
    const c = await studentCookie(ids[0]!);
    const other = await studentCookie(ids[1]!);
    const body = { title: "Campus bus tracker", description: "Built a live bus tracker with maps for our college.", url: "https://github.com/example/bus", skillCodes: ["ARCH"] };
    const r = await call(projectsPOST, { body, cookie: c });
    expect(r.status).toBe(201);
    const pid = r.json.id as string;
    expect((await call(projectsPOST, { body: { ...body, url: "javascript:alert(1)" }, cookie: c })).status).toBe(400);
    expect((await call(projectsPOST, { body: { ...body, skillCodes: ["NOPE"] }, cookie: c })).status).toBe(400);
    expect((await call(projectPUT, { method: "PUT", body: { ...body, title: "Hijacked title" }, cookie: other, params: { id: pid } })).status).toBe(404);
    expect((await call(projectDELETE, { method: "DELETE", cookie: other, params: { id: pid } })).status).toBe(404);
    expect((await call(projectPUT, { method: "PUT", body: { ...body, title: "Campus bus tracker v2" }, cookie: c, params: { id: pid } })).status).toBe(200);
    for (let i = 0; i < 9; i++) await call(projectsPOST, { body: { ...body, title: `Project number ${i}` }, cookie: c });
    expect((await call(projectsPOST, { body, cookie: c })).status).toBe(400); // 11th
    expect((await call(projectDELETE, { method: "DELETE", cookie: c, params: { id: pid } })).status).toBe(200);
    expect(await db.studentProject.count({ where: { studentId: ids[0] } })).toBe(9);
  });

  it("PRF-06 links: LinkedIn/GitHub on their domain, portfolio any https, blank clears", async () => {
    const c = await studentCookie(ids[0]!);
    expect((await call(linksPUT, { method: "PUT", body: { linkedinUrl: "https://evil.example/in/x", githubUrl: "", portfolioUrl: "" }, cookie: c })).status).toBe(400);
    expect((await call(linksPUT, { method: "PUT", body: { linkedinUrl: "https://www.linkedin.com/in/x", githubUrl: "https://github.com/x", portfolioUrl: "https://x.example.in" }, cookie: c })).status).toBe(200);
    expect((await call(linksPUT, { method: "PUT", body: { linkedinUrl: "", githubUrl: "https://github.com/x", portfolioUrl: "" }, cookie: c })).status).toBe(200);
    const s = await db.student.findUniqueOrThrow({ where: { id: ids[0] } });
    expect([s.linkedinUrl, s.githubUrl, s.portfolioUrl]).toEqual([null, "https://github.com/x", null]);
    const prof = await call(profileGET, { cookie: c });
    expect((prof.json.profile as { completeness: number }).completeness).toBe(5); // online profiles section only (PRF-3 weights)
  });

  // ── ATT ──
  // ── INS ──
  it("INS-01 adoption counts match SQL; deleted excluded; institution filter applies", async () => {
    const ea = await roleByName("Enterprise Architect");
    await db.student.update({ where: { id: ids[0] }, data: { targetRoleId: ea.id } });
    await db.studentSkill.create({ data: { studentId: ids[1]!, skillCode: "ARCH", selfLevel: 2 } });
    await db.studentProject.create({ data: { studentId: ids[2]!, title: "x", description: "y" } });
    await studentCookie(ids[3]!);
    await db.student.update({ where: { id: ids[5] }, data: { deletedAt: new Date(), targetRoleId: ea.id } });
    const all = await insights();
    expect(all.adoption).toMatchObject({ total: 5, activated: 1, withRole: 1, selfRated: 1, verified: 0, withProject: 1 });
    expect((await insights({ institutionId: m.inst2.id })).adoption.total).toBe(1);
  });

  it("INS-02 readiness classes and the ready list (ready + nearly only, role filter)", async () => {
    const ea = await roleByName("Enterprise Architect");
    for (const [i, meet] of [[0, 5], [1, 4], [2, 2]] as const) {
      await db.student.update({ where: { id: ids[i] }, data: { targetRoleId: ea.id } });
      await db.studentSkill.createMany({ data: ea.skills.slice(0, meet).map((s) => ({ studentId: ids[i]!, skillCode: s.skillCode, selfLevel: s.level })) });
    }
    const d = await insights();
    expect(d.readiness).toEqual({ ready: 1, nearly: 1, developing: 1, "no-role": 3 }); // 6 students, 3 without a role
    const list = await readyList({});
    expect(list.map((r) => [r.id, r.readiness])).toEqual([[ids[0], "ready"], [ids[1], "nearly"]]);
    expect(await readyList({ roleId: (await roleByName("Agentic AI Engineer")).id })).toEqual([]);
    expect((await readyList({ level: "ready" })).length).toBe(1);
  });

  it("INS-03 skill gaps ranked by students not meeting; heatmap share = met ÷ counted", async () => {
    const ea = await roleByName("Enterprise Architect");
    for (const i of [0, 1]) await db.student.update({ where: { id: ids[i] }, data: { targetRoleId: ea.id } });
    await db.studentSkill.create({ data: { studentId: ids[0]!, skillCode: "ARCH", selfLevel: 4 } }); // ARCH met by 1 of 2
    const d = await insights();
    const arch = d.skillGaps.find((g) => g.code === "ARCH")!;
    expect(arch).toMatchObject({ needed: 2, met: 1, notMet: 1 });
    expect(d.skillGaps[0]!.notMet).toBe(2);
    const cells = Object.values(d.heatmap.cells);
    const totals = cells.reduce((a, c) => ({ met: a.met + c.met, n: a.n + c.n }), { met: 0, n: 0 });
    expect(totals).toEqual({ met: 1, n: 10 }); // 2 students × 5 required skills
  });

  it("INS-05 ready-list export needs permission, is CSV-safe and audited", async () => {
    const ea = await roleByName("Enterprise Architect");
    await db.student.update({ where: { id: ids[0] }, data: { targetRoleId: ea.id, fullName: "=cmd" } });
    await db.studentSkill.createMany({ data: ea.skills.map((s) => ({ studentId: ids[0]!, skillCode: s.skillCode, selfLevel: s.level })) });
    const vw = await signedIn("VIEWER");
    expect((await call(readyExportPOST, { body: {}, cookie: vw.cookie })).status).toBe(403);
    const ad = await signedIn("ADMIN");
    const r = await call(readyExportPOST, { body: {}, cookie: ad.cookie });
    expect(r.status).toBe(200);
    expect(r.text).toContain("'=cmd");
    expect(r.text).toContain("Ready for role");
    expect(await db.auditLog.count({ where: { action: "insights.ready_export" } })).toBe(1);
  });
});
