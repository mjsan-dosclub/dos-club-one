import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { GET, POST } from "@/app/api/mobile/profile-lists/[kind]/route";
import { PUT, DELETE } from "@/app/api/mobile/profile-lists/[kind]/[id]/route";

// DC-312: Key skills and tools edited on the phone, with the web's own rules.
const headers = (token: string | null) => ({ "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) });
const kind = (k: string) => ({ params: Promise.resolve({ kind: k }) });
const item = (k: string, id: string) => ({ params: Promise.resolve({ kind: k, id }) });
const list = (token: string | null, k = "tools") => GET(new Request("http://localhost/api/mobile/profile-lists/" + k, { headers: headers(token) }), kind(k));
const add = (token: string | null, body: unknown, k = "tools") => POST(new Request("http://localhost/api/mobile/profile-lists/" + k, { method: "POST", headers: headers(token), body: JSON.stringify(body) }), kind(k));
const change = (token: string | null, id: string, body: unknown) => PUT(new Request("http://localhost/api/mobile/profile-lists/tools/" + id, { method: "PUT", headers: headers(token), body: JSON.stringify(body) }), item("tools", id));
const remove = (token: string | null, id: string) => DELETE(new Request("http://localhost/api/mobile/profile-lists/tools/" + id, { method: "DELETE", headers: headers(token) }), item("tools", id));

async function fixture(email: string, mobile: string) {
  const degree = await db.degree.upsert({ where: { nameKey: "be-mobile-lists" }, update: {}, create: { name: "B.E. Lists Test", nameKey: "be-mobile-lists", level: "UG" } });
  const dept = await db.department.upsert({ where: { nameKey: "cse-mobile-lists" }, update: {}, create: { name: "CSE Lists Test", nameKey: "cse-mobile-lists" } });
  const m = await db.member.create({ data: { name: "Meena Ramesh", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), mobile, college: "Sample College of Engineering", yearOfStudy: "2nd year", courseStartYear: 2025, passOutYear: 2029, degreeId: degree.id, departmentId: dept.id } });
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

describe("mobile Key skills and tools", () => {
  it("needs a signed-in phone, and only knows sections that are built", async () => {
    expect((await list(null)).status).toBe(401);
    expect((await add(null, { name: "Python" })).status).toBe(401);
    const { token } = await fixture("meena.r@college.example.test", "9000000021");
    expect((await list(token, "projects")).status).toBe(404);
    expect((await add(token, { name: "Python" }, "accomplishments")).status).toBe(404);
  });

  it("adds, lists, changes and deletes a tool, and the web sees the same rows with an audit row each", async () => {
    const { m, token } = await fixture("meena.r@college.example.test", "9000000021");
    const a = await add(token, { name: "Python", version: "3.12", experienceMonths: 18, lastUsedYear: 2026 });
    expect(a.status).toBe(201);
    const { id } = await a.json();
    let l = await (await list(token)).json();
    expect(l.max).toBe(30);
    expect(l.items).toEqual([{ id, name: "Python", version: "3.12", experienceMonths: 18, lastUsedYear: 2026 }]);
    expect((await change(token, id, { name: "Python", version: "3.13", experienceMonths: 20, lastUsedYear: 2026 })).status).toBe(200);
    l = await (await list(token)).json();
    expect(l.items[0]).toMatchObject({ version: "3.13", experienceMonths: 20 });
    const studentId = (await db.member.findUniqueOrThrow({ where: { id: m.id } })).studentId!;
    expect(await db.studentTool.count({ where: { studentId } })).toBe(1);
    expect((await remove(token, id)).status).toBe(200);
    expect((await (await list(token)).json()).items).toEqual([]);
    const actions = (await db.auditLog.findMany({ where: { entityId: studentId, action: { startsWith: "profile.tools_" } }, orderBy: { createdAt: "asc" } })).map((r) => r.action);
    expect(actions).toEqual(["profile.tools_add", "profile.tools_update", "profile.tools_delete"]);
  });

  it("refuses what the web refuses, field by field: empty name, a duplicate, a bad year", async () => {
    const { token } = await fixture("meena.r@college.example.test", "9000000021");
    const bad = await add(token, { name: "", experienceMonths: 5000, lastUsedYear: 1800 });
    expect(bad.status).toBe(400);
    expect(Object.keys((await bad.json()).fields).sort()).toEqual(["experienceMonths", "lastUsedYear", "name"]);
    expect((await add(token, { name: "Git" })).status).toBe(201);
    const dup = await add(token, { name: "Git" });
    expect(dup.status).toBe(409);
    expect((await dup.json()).fields).toEqual({ name: "Already added" });
  });

  it("stops at the limit of 30", async () => {
    const { token } = await fixture("meena.r@college.example.test", "9000000021");
    for (let i = 0; i < 30; i++) expect((await add(token, { name: `Tool ${i}` })).status).toBe(201);
    const r = await add(token, { name: "One more" });
    expect(r.status).toBe(400);
    expect((await r.json()).error).toMatch(/up to 30/);
  });

  it("another student's item answers 404 and is left alone", async () => {
    const a = await fixture("meena.r@college.example.test", "9000000021");
    const b = await fixture("arun.k@college.example.test", "9000000022");
    const { id } = await (await add(a.token, { name: "Rust" })).json();
    expect((await change(b.token, id, { name: "Hacked" })).status).toBe(404);
    expect((await remove(b.token, id)).status).toBe(404);
    expect((await (await list(a.token)).json()).items[0].name).toBe("Rust");
  });
});
