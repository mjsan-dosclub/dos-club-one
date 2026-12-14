import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { mobileSkills } from "@/server/mobile/skills";
import { GET, PUT } from "@/app/api/mobile/target-role/route";

// DC-325: the student chooses a target role on the phone, found with everyday job words, with the web's own rules.
const headers = (token: string | null) => ({ "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) });
const get = (token: string | null, q = "") => GET(new Request(`http://localhost/api/mobile/target-role${q ? `?q=${encodeURIComponent(q)}` : ""}`, { headers: headers(token) }));
const put = (token: string | null, body: unknown) => PUT(new Request("http://localhost/api/mobile/target-role", { method: "PUT", headers: headers(token), body: JSON.stringify(body) }));

async function fixture() {
  const degree = await db.degree.upsert({ where: { nameKey: "be-mobile-target" }, update: {}, create: { name: "B.E. Target Test", nameKey: "be-mobile-target", level: "UG" } });
  const dept = await db.department.upsert({ where: { nameKey: "cse-mobile-target" }, update: {}, create: { name: "CSE Target Test", nameKey: "cse-mobile-target" } });
  const email = "meena.r@college.example.test";
  const m = await db.member.create({ data: { name: "Meena Ramesh", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), mobile: "9000000096", college: "Sample College of Engineering", yearOfStudy: "2nd year", courseStartYear: 2025, passOutYear: 2029, degreeId: degree.id, departmentId: dept.id } });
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

describe("mobile target role", () => {
  it("needs a signed-in phone", async () => {
    expect((await get(null)).status).toBe(401);
    expect((await put(null, { roleId: null })).status).toBe(401);
  });

  it("starts with no role and lists entry-level roles when nothing is typed", async () => {
    const { token } = await fixture();
    const j = await (await get(token)).json();
    expect(j.current).toBeNull();
    expect(j.roles.length).toBeGreaterThan(5);
    expect(j.roles.length).toBeLessThanOrEqual(30);
    expect(j.roles[0]).toMatchObject({ id: expect.any(String), name: expect.any(String), category: expect.any(String) });
  });

  it("finds roles with everyday job words, like the website", async () => {
    const { token } = await fixture();
    const tester = await (await get(token, "tester")).json();
    expect(tester.roles.map((r: { name: string }) => r.name)).toContain("QA / SDET Engineer");
    const designer = await (await get(token, "designer")).json();
    expect(designer.roles.map((r: { name: string }) => r.name)).toContain("UX Designer");
    expect((await (await get(token, "zzzzqqq")).json()).roles).toEqual([]);
  });

  it("saves a role, shows it as current and in the skills data, then clears it", async () => {
    const { m, token } = await fixture();
    const role = await db.ontRole.findFirstOrThrow({ where: { isActive: true, skills: { some: {} } } });
    expect((await put(token, { roleId: role.id })).status).toBe(200);
    expect((await (await get(token)).json()).current).toMatchObject({ id: role.id, name: role.name });
    expect((await mobileSkills(m.id))!.target).toMatchObject({ name: role.name });
    expect((await put(token, { roleId: null })).status).toBe(200);
    expect((await (await get(token)).json()).current).toBeNull();
  });

  it("refuses an unknown or retired role and says what to do", async () => {
    const { token } = await fixture();
    const r = await put(token, { roleId: "11111111-1111-4111-8111-111111111111" });
    expect(r.status).toBe(400);
    const j = await r.json();
    expect(j.error).toBe("Choose an active role");
    const bad = await put(token, { roleId: "not-an-id" });
    expect(bad.status).toBe(422);
    expect(JSON.stringify(await bad.json())).toContain("Choose a role from the list");
  });

  it("gives each gap its skill code, levels and the level names for the Update screen", async () => {
    const { m, token } = await fixture();
    const role = await db.ontRole.findFirstOrThrow({ where: { isActive: true, skills: { some: {} } } });
    expect((await put(token, { roleId: role.id })).status).toBe(200);
    const s = (await mobileSkills(m.id))!;
    expect(s.career.gaps.length).toBeGreaterThan(0);
    expect(s.career.gaps[0]).toMatchObject({ code: expect.any(String), neededLevel: expect.any(Number), youLevel: expect.any(Number) });
    expect(s.career.levels.length).toBe(6);
  });
});
