import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { GET, POST } from "@/app/api/mobile/profile-lists/[kind]/route";
import { PUT, DELETE } from "@/app/api/mobile/profile-lists/[kind]/[id]/route";

// DC-316: Internships edited on the phone, with the web's own rules.
const headers = (token: string | null) => ({ "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) });
const list = (token: string | null) => GET(new Request("http://localhost/api/mobile/profile-lists/internships", { headers: headers(token) }), { params: Promise.resolve({ kind: "internships" }) });
const add = (token: string | null, body: unknown) => POST(new Request("http://localhost/api/mobile/profile-lists/internships", { method: "POST", headers: headers(token), body: JSON.stringify(body) }), { params: Promise.resolve({ kind: "internships" }) });
const change = (token: string | null, id: string, body: unknown) => PUT(new Request("http://localhost/api/mobile/profile-lists/internships/" + id, { method: "PUT", headers: headers(token), body: JSON.stringify(body) }), { params: Promise.resolve({ kind: "internships", id }) });
const remove = (token: string | null, id: string) => DELETE(new Request("http://localhost/api/mobile/profile-lists/internships/" + id, { method: "DELETE", headers: headers(token) }), { params: Promise.resolve({ kind: "internships", id }) });

async function fixture(email: string, mobile: string) {
  const degree = await db.degree.upsert({ where: { nameKey: "be-mobile-intern" }, update: {}, create: { name: "B.E. Intern Test", nameKey: "be-mobile-intern", level: "UG" } });
  const dept = await db.department.upsert({ where: { nameKey: "cse-mobile-intern" }, update: {}, create: { name: "CSE Intern Test", nameKey: "cse-mobile-intern" } });
  const m = await db.member.create({ data: { name: "Meena Ramesh", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), mobile, college: "Sample College of Engineering", yearOfStudy: "2nd year", courseStartYear: 2025, passOutYear: 2029, degreeId: degree.id, departmentId: dept.id } });
  const token = await createMemberSession(m.id, { ttlMs: MOBILE_SESSION_MS });
  return { m, token };
}

const internship = { organisation: "Sample Tech Pvt Ltd", role: "Software intern", location: "Chennai", workMode: "HYBRID", startMonth: "2026-06", endMonth: "2026-08", stipendMonthly: "10000", description: "Built reports for the support team and fixed small bugs in the portal.", skillCodes: [] as string[] };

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

describe("mobile internships", () => {
  it("needs a signed-in phone", async () => {
    expect((await list(null)).status).toBe(401);
    expect((await add(null, internship)).status).toBe(401);
  });

  it("gives the work mode names and the limit of 10; the list starts empty", async () => {
    const { token } = await fixture("meena.r@college.example.test", "9000000061");
    const j = await (await list(token)).json();
    expect(j.max).toBe(10);
    expect(j.items).toEqual([]);
    expect(j.workModes.map((w: { label: string }) => w.label)).toEqual(["On-site", "Hybrid", "Remote"]);
    expect(j.catalog.length).toBeGreaterThan(10);
  });

  it("adds, lists (newest start first), changes and deletes, with the web's audit rows", async () => {
    const { m, token } = await fixture("meena.r@college.example.test", "9000000062");
    const [a] = await db.ontSkill.findMany({ where: { isActive: true }, take: 1, orderBy: { code: "asc" } });
    const first = await add(token, { ...internship, skillCodes: [a.code] });
    expect(first.status).toBe(201);
    const { id } = await first.json();
    expect((await add(token, { ...internship, organisation: "Newer Co", startMonth: "2026-10", endMonth: "", workMode: "", stipendMonthly: "", location: "" })).status).toBe(201);
    let j = await (await list(token)).json();
    expect(j.items.map((i: { organisation: string }) => i.organisation)).toEqual(["Newer Co", "Sample Tech Pvt Ltd"]);
    expect(j.items[0]).toMatchObject({ endMonth: null, workMode: null, stipendMonthly: null, location: null });
    expect(j.items[1]).toMatchObject({ role: "Software intern", workMode: "HYBRID", stipendMonthly: 10000, startMonth: "2026-06", endMonth: "2026-08", skillCodes: [a.code] });
    expect((await change(token, id, { ...internship, role: "Senior intern" })).status).toBe(200);
    j = await (await list(token)).json();
    expect(j.items.find((i: { id: string }) => i.id === id).role).toBe("Senior intern");
    expect((await remove(token, id)).status).toBe(200);
    expect((await (await list(token)).json()).items).toHaveLength(1);
    const studentId = (await db.member.findUniqueOrThrow({ where: { id: m.id } })).studentId!;
    const actions = (await db.auditLog.findMany({ where: { entityId: studentId, action: { startsWith: "profile.internships_" } }, orderBy: { createdAt: "asc" } })).map((r) => r.action);
    expect(actions).toEqual(["profile.internships_add", "profile.internships_add", "profile.internships_update", "profile.internships_delete"]);
  });

  it("refuses bad details with a message per field", async () => {
    const { token } = await fixture("meena.r@college.example.test", "9000000063");
    const r = await add(token, { ...internship, organisation: "S", description: "too short", stipendMonthly: "abc" });
    expect(r.status).toBe(400);
    expect(Object.keys((await r.json()).fields).sort()).toEqual(["description", "organisation", "stipendMonthly"]);
    const order = await add(token, { ...internship, startMonth: "2026-09", endMonth: "2026-06" }); // the date order is checked once the other fields are valid, as on the web
    expect((await order.json()).fields.endMonth).toBe("End is before start");
    const noStart = await add(token, { ...internship, startMonth: "" });
    expect((await noStart.json()).fields.startMonth).toBe("Start month is required");
  });

  it("stops at 10 and never touches another student's entry", async () => {
    const one = await fixture("meena.r@college.example.test", "9000000064");
    const two = await fixture("arun.k@college.example.test", "9000000065");
    const firstId = (await (await add(one.token, internship)).json()).id;
    for (let i = 1; i < 10; i++) expect((await add(one.token, internship)).status).toBe(201);
    const over = await add(one.token, internship);
    expect(over.status).toBe(400);
    expect((await over.json()).error).toMatch(/up to 10/);
    expect((await change(two.token, firstId, internship)).status).toBe(404);
    expect((await remove(two.token, firstId)).status).toBe(404);
  });
});
