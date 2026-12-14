import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { GET, POST } from "@/app/api/mobile/projects/route";
import { PUT, DELETE } from "@/app/api/mobile/projects/[id]/route";

// DC-314: Projects edited on the phone, with the web's own rules.
const headers = (token: string | null) => ({ "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) });
const list = (token: string | null) => GET(new Request("http://localhost/api/mobile/projects", { headers: headers(token) }));
const add = (token: string | null, body: unknown) => POST(new Request("http://localhost/api/mobile/projects", { method: "POST", headers: headers(token), body: JSON.stringify(body) }));
const change = (token: string | null, id: string, body: unknown) => PUT(new Request("http://localhost/api/mobile/projects/" + id, { method: "PUT", headers: headers(token), body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
const remove = (token: string | null, id: string) => DELETE(new Request("http://localhost/api/mobile/projects/" + id, { method: "DELETE", headers: headers(token) }), { params: Promise.resolve({ id }) });

async function fixture(email: string, mobile: string) {
  const degree = await db.degree.upsert({ where: { nameKey: "be-mobile-projects" }, update: {}, create: { name: "B.E. Projects Test", nameKey: "be-mobile-projects", level: "UG" } });
  const dept = await db.department.upsert({ where: { nameKey: "cse-mobile-projects" }, update: {}, create: { name: "CSE Projects Test", nameKey: "cse-mobile-projects" } });
  const m = await db.member.create({ data: { name: "Meena Ramesh", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), mobile, college: "Sample College of Engineering", yearOfStudy: "2nd year", courseStartYear: 2025, passOutYear: 2029, degreeId: degree.id, departmentId: dept.id } });
  const token = await createMemberSession(m.id, { ttlMs: MOBILE_SESSION_MS });
  return { m, token };
}

const project = { title: "College event portal", description: "Built the sign-up and check-in pages for the college events.", projectType: "ACADEMIC", role: "Backend developer", url: "https://github.com/example/portal", startMonth: "2026-06", endMonth: "2026-09", skillCodes: [] as string[] };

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

describe("mobile projects", () => {
  it("needs a signed-in phone", async () => {
    expect((await list(null)).status).toBe(401);
    expect((await add(null, project)).status).toBe(401);
    expect((await change(null, "x", project)).status).toBe(401);
    expect((await remove(null, "x")).status).toBe(401);
  });

  it("gives the type names, the limit and the catalog; the list starts empty", async () => {
    const { token } = await fixture("meena.r@college.example.test", "9000000041");
    const j = await (await list(token)).json();
    expect(j.max).toBe(10);
    expect(j.items).toEqual([]);
    expect(j.types.map((t: { label: string }) => t.label)).toEqual(["Academic", "Personal", "Internship", "Open source", "Hackathon"]);
    expect(j.catalog.length).toBeGreaterThan(10);
  });

  it("adds, lists, changes and deletes a project, with the web's audit rows", async () => {
    const { m, token } = await fixture("meena.r@college.example.test", "9000000042");
    const [a, b] = await db.ontSkill.findMany({ where: { isActive: true }, take: 2, orderBy: { code: "asc" } });
    const added = await add(token, { ...project, skillCodes: [a.code, b.code] });
    expect(added.status).toBe(201);
    const { id } = await added.json();
    let j = await (await list(token)).json();
    expect(j.items).toHaveLength(1);
    expect(j.items[0]).toMatchObject({ title: "College event portal", projectType: "ACADEMIC", role: "Backend developer", startMonth: "2026-06", endMonth: "2026-09", skillCodes: [a.code, b.code] });
    expect((await change(token, id, { ...project, title: "College events portal", projectType: "PERSONAL", endMonth: "" })).status).toBe(200);
    j = await (await list(token)).json();
    expect(j.items[0]).toMatchObject({ title: "College events portal", projectType: "PERSONAL", endMonth: null });
    expect((await remove(token, id)).status).toBe(200);
    expect((await (await list(token)).json()).items).toEqual([]);
    const studentId = (await db.member.findUniqueOrThrow({ where: { id: m.id } })).studentId!;
    const actions = (await db.auditLog.findMany({ where: { entityId: studentId, action: { startsWith: "profile.project_" } }, orderBy: { createdAt: "asc" } })).map((r) => `${r.action} by ${r.actorId}`);
    expect(actions).toEqual([`profile.project_add by student:${m.id}`, `profile.project_update by student:${m.id}`, `profile.project_delete by student:${m.id}`]);
  });

  it("refuses bad details with a message per field", async () => {
    const { token } = await fixture("meena.r@college.example.test", "9000000043");
    const r = await add(token, { ...project, title: "Hi", description: "short", url: "not a link", startMonth: "2026-09", endMonth: "2026-06" });
    expect(r.status).toBe(400);
    const j = await r.json();
    expect(Object.keys(j.fields).sort()).toEqual(["description", "endMonth", "title", "url"]);
    expect(j.fields.endMonth).toBe("End is before start");
    const unknown = await add(token, { ...project, skillCodes: ["NOPE"] });
    expect(unknown.status).toBe(400);
    expect((await unknown.json()).error).toMatch(/Unknown or retired skill/);
  });

  it("stops at 10 projects and never touches another student's project", async () => {
    const one = await fixture("meena.r@college.example.test", "9000000044");
    const two = await fixture("arun.k@college.example.test", "9000000045");
    const firstId = (await (await add(one.token, project)).json()).id;
    for (let i = 1; i < 10; i++) expect((await add(one.token, { ...project, title: `Project number ${i}` })).status).toBe(201);
    const over = await add(one.token, project);
    expect(over.status).toBe(400);
    expect((await over.json()).error).toMatch(/up to 10 projects/);
    expect((await change(two.token, firstId, project)).status).toBe(404);
    expect((await remove(two.token, firstId)).status).toBe(404);
    expect((await (await list(one.token)).json()).items).toHaveLength(10);
  });
});
