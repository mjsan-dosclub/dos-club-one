import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { GET, POST } from "@/app/api/mobile/profile-lists/[kind]/route";
import { PUT, DELETE } from "@/app/api/mobile/profile-lists/[kind]/[id]/route";

// DC-318: Accomplishments edited on the phone, with the web's own rules.
const headers = (token: string | null) => ({ "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) });
const list = (token: string | null) => GET(new Request("http://localhost/api/mobile/profile-lists/accomplishments", { headers: headers(token) }), { params: Promise.resolve({ kind: "accomplishments" }) });
const add = (token: string | null, body: unknown) => POST(new Request("http://localhost/api/mobile/profile-lists/accomplishments", { method: "POST", headers: headers(token), body: JSON.stringify(body) }), { params: Promise.resolve({ kind: "accomplishments" }) });
const change = (token: string | null, id: string, body: unknown) => PUT(new Request("http://localhost/api/mobile/profile-lists/accomplishments/" + id, { method: "PUT", headers: headers(token), body: JSON.stringify(body) }), { params: Promise.resolve({ kind: "accomplishments", id }) });
const remove = (token: string | null, id: string) => DELETE(new Request("http://localhost/api/mobile/profile-lists/accomplishments/" + id, { method: "DELETE", headers: headers(token) }), { params: Promise.resolve({ kind: "accomplishments", id }) });

async function fixture(email: string, mobile: string) {
  const degree = await db.degree.upsert({ where: { nameKey: "be-mobile-acc" }, update: {}, create: { name: "B.E. Acc Test", nameKey: "be-mobile-acc", level: "UG" } });
  const dept = await db.department.upsert({ where: { nameKey: "cse-mobile-acc" }, update: {}, create: { name: "CSE Acc Test", nameKey: "cse-mobile-acc" } });
  const m = await db.member.create({ data: { name: "Meena Ramesh", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), mobile, college: "Sample College of Engineering", yearOfStudy: "2nd year", courseStartYear: 2025, passOutYear: 2029, degreeId: degree.id, departmentId: dept.id } });
  const token = await createMemberSession(m.id, { ttlMs: MOBILE_SESSION_MS });
  return { m, token };
}

const acc = { type: "HACKATHON", title: "Winner, Smart India Hackathon 2026", issuer: "Ministry of Education", date: "2026-09-12", url: "https://example.test/sih", description: "Led a team of six to build a bus tracking app." };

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

describe("mobile accomplishments", () => {
  it("needs a signed-in phone", async () => {
    expect((await list(null)).status).toBe(401);
    expect((await add(null, acc)).status).toBe(401);
  });

  it("gives the type names and the limit of 20; the list starts empty", async () => {
    const { token } = await fixture("meena.r@college.example.test", "9000000081");
    const j = await (await list(token)).json();
    expect(j.max).toBe(20);
    expect(j.items).toEqual([]);
    expect(j.types.map((t: { label: string }) => t.label)).toEqual(["Award / scholarship", "Hackathon / competition", "Publication / paper", "Open-source contribution", "Volunteering / leadership", "Other"]);
  });

  it("adds, lists (newest date first), changes and deletes, with the web's audit rows", async () => {
    const { m, token } = await fixture("meena.r@college.example.test", "9000000082");
    const first = await add(token, acc);
    expect(first.status).toBe(201);
    const { id } = await first.json();
    expect((await add(token, { type: "AWARD", title: "Merit scholarship", issuer: "", date: "2026-11-02", url: "", description: "" })).status).toBe(201);
    let j = await (await list(token)).json();
    expect(j.items.map((a: { title: string }) => a.title)).toEqual(["Merit scholarship", "Winner, Smart India Hackathon 2026"]);
    expect(j.items[0]).toMatchObject({ type: "AWARD", issuer: null, url: null, description: null, date: "2026-11-02" });
    expect(j.items[1]).toMatchObject({ type: "HACKATHON", issuer: "Ministry of Education", date: "2026-09-12" });
    expect((await change(token, id, { ...acc, issuer: "Government of India" })).status).toBe(200);
    j = await (await list(token)).json();
    expect(j.items.find((a: { id: string }) => a.id === id).issuer).toBe("Government of India");
    expect((await remove(token, id)).status).toBe(200);
    expect((await (await list(token)).json()).items).toHaveLength(1);
    const studentId = (await db.member.findUniqueOrThrow({ where: { id: m.id } })).studentId!;
    const actions = (await db.auditLog.findMany({ where: { entityId: studentId, action: { startsWith: "profile.accomplishments_" } }, orderBy: { createdAt: "asc" } })).map((r) => r.action);
    expect(actions).toEqual(["profile.accomplishments_add", "profile.accomplishments_add", "profile.accomplishments_update", "profile.accomplishments_delete"]);
  });

  it("refuses bad details with a message per field", async () => {
    const { token } = await fixture("meena.r@college.example.test", "9000000083");
    const r = await add(token, { ...acc, type: "", title: "A", url: "not a link", date: "2026-02-31" });
    expect(r.status).toBe(400);
    const j = await r.json();
    expect(Object.keys(j.fields).sort()).toEqual(["date", "title", "type", "url"]);
    expect(j.fields.type).toBe("Choose a type");
    expect(j.fields.date).toBe("Date does not exist");
  });

  it("stops at 20 and never touches another student's entry", async () => {
    const one = await fixture("meena.r@college.example.test", "9000000084");
    const two = await fixture("arun.k@college.example.test", "9000000085");
    const firstId = (await (await add(one.token, acc)).json()).id;
    for (let i = 1; i < 20; i++) expect((await add(one.token, acc)).status).toBe(201);
    const over = await add(one.token, acc);
    expect(over.status).toBe(400);
    expect((await over.json()).error).toMatch(/up to 20/);
    expect((await change(two.token, firstId, acc)).status).toBe(404);
    expect((await remove(two.token, firstId)).status).toBe(404);
  });
});
