import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { GET, PUT } from "@/app/api/mobile/skill-levels/route";

// DC-313: the student rates their own skills on the phone, with the web's own rules.
const headers = (token: string | null) => ({ "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) });
const get = (token: string | null) => GET(new Request("http://localhost/api/mobile/skill-levels", { headers: headers(token) }));
const put = (token: string | null, body: unknown) => PUT(new Request("http://localhost/api/mobile/skill-levels", { method: "PUT", headers: headers(token), body: JSON.stringify(body) }));

async function fixture() {
  const degree = await db.degree.upsert({ where: { nameKey: "be-mobile-levels" }, update: {}, create: { name: "B.E. Levels Test", nameKey: "be-mobile-levels", level: "UG" } });
  const dept = await db.department.upsert({ where: { nameKey: "cse-mobile-levels" }, update: {}, create: { name: "CSE Levels Test", nameKey: "cse-mobile-levels" } });
  const email = "meena.r@college.example.test";
  const m = await db.member.create({ data: { name: "Meena Ramesh", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), mobile: "9000000031", college: "Sample College of Engineering", yearOfStudy: "2nd year", courseStartYear: 2025, passOutYear: 2029, degreeId: degree.id, departmentId: dept.id } });
  const token = await createMemberSession(m.id, { ttlMs: MOBILE_SESSION_MS });
  return { m, token };
}

beforeEach(async () => {
  await db.memberSession.deleteMany();
  await db.invite.deleteMany();
  await db.identityLink.deleteMany();
  await db.member.deleteMany();
  await db.student.deleteMany({ where: { email: { endsWith: "@college.example.test" } } });
});

afterAll(async () => {
  await db.memberSession.deleteMany();
});

describe("mobile skill levels", () => {
  it("needs a signed-in phone", async () => {
    expect((await get(null)).status).toBe(401);
    expect((await put(null, { ratings: [] })).status).toBe(401);
  });

  it("gives the level names, the student's skills and the catalog", async () => {
    const { token } = await fixture();
    const j = await (await get(token)).json();
    expect(j.levels.map((l: { n: number }) => l.n)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(j.skills).toEqual([]);
    expect(j.catalog.length).toBeGreaterThan(10);
    expect(Object.keys(j.catalog[0]).sort()).toEqual(["category", "code", "name"]);
  });

  it("saves the student's own levels; a verified level stays untouched and is shown", async () => {
    const { m, token } = await fixture();
    const [a, b] = await db.ontSkill.findMany({ where: { isActive: true }, take: 2, orderBy: { code: "asc" } });
    expect((await put(token, { ratings: [{ code: a.code, level: 3 }, { code: b.code, level: 1 }] })).status).toBe(200);
    const studentId = (await db.member.findUniqueOrThrow({ where: { id: m.id } })).studentId!;
    await db.studentSkill.update({ where: { studentId_skillCode: { studentId, skillCode: a.code } }, data: { verifiedLevel: 4 } });
    expect((await put(token, { ratings: [{ code: a.code, level: 2 }] })).status).toBe(200);
    const j = await (await get(token)).json();
    const row = j.skills.find((s: { code: string }) => s.code === a.code);
    expect(row).toMatchObject({ self: 2, verified: 4 });
    expect(j.skills).toHaveLength(2);
    expect(await db.auditLog.count({ where: { entityId: studentId, action: "profile.self_ratings" } })).toBe(2);
  });

  it("refuses an unknown skill, a repeated skill and a level outside 0 to 6, with a message", async () => {
    const { token } = await fixture();
    const [a] = await db.ontSkill.findMany({ where: { isActive: true }, take: 1 });
    const unknown = await put(token, { ratings: [{ code: "NOPE", level: 2 }] });
    expect(unknown.status).toBe(400);
    expect((await unknown.json()).error).toMatch(/Unknown or retired skill/);
    const twice = await put(token, { ratings: [{ code: a.code, level: 2 }, { code: a.code, level: 3 }] });
    expect(twice.status).toBe(400);
    expect((await twice.json()).error).toMatch(/only once/);
    expect((await put(token, { ratings: [{ code: a.code, level: 9 }] })).status).toBe(400);
  });
});
