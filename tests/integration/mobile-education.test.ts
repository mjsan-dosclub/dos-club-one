import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { GET, POST } from "@/app/api/mobile/profile-lists/[kind]/route";
import { PUT, DELETE } from "@/app/api/mobile/profile-lists/[kind]/[id]/route";

// DC-315: Education edited on the phone, with the web's own rules.
const headers = (token: string | null) => ({ "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) });
const list = (token: string | null) => GET(new Request("http://localhost/api/mobile/profile-lists/education", { headers: headers(token) }), { params: Promise.resolve({ kind: "education" }) });
const add = (token: string | null, body: unknown) => POST(new Request("http://localhost/api/mobile/profile-lists/education", { method: "POST", headers: headers(token), body: JSON.stringify(body) }), { params: Promise.resolve({ kind: "education" }) });
const change = (token: string | null, id: string, body: unknown) => PUT(new Request("http://localhost/api/mobile/profile-lists/education/" + id, { method: "PUT", headers: headers(token), body: JSON.stringify(body) }), { params: Promise.resolve({ kind: "education", id }) });
const remove = (token: string | null, id: string) => DELETE(new Request("http://localhost/api/mobile/profile-lists/education/" + id, { method: "DELETE", headers: headers(token) }), { params: Promise.resolve({ kind: "education", id }) });

async function fixture(email: string, mobile: string) {
  const degree = await db.degree.upsert({ where: { nameKey: "be-mobile-edu" }, update: {}, create: { name: "B.E. Edu Test", nameKey: "be-mobile-edu", level: "UG" } });
  const dept = await db.department.upsert({ where: { nameKey: "cse-mobile-edu" }, update: {}, create: { name: "CSE Edu Test", nameKey: "cse-mobile-edu" } });
  const m = await db.member.create({ data: { name: "Meena Ramesh", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), mobile, college: "Sample College of Engineering", yearOfStudy: "2nd year", courseStartYear: 2025, passOutYear: 2029, degreeId: degree.id, departmentId: dept.id } });
  const token = await createMemberSession(m.id, { ttlMs: MOBILE_SESSION_MS });
  return { m, token };
}

const class12 = { level: "CLASS_12", institution: "Sample Higher Secondary School", board: "State Board", course: "", specialization: "Maths and Science", medium: "English", startYear: "2023", endYear: "2025", ongoing: false, gradingSystem: "PERCENTAGE", score: "91.5" };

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

describe("mobile education", () => {
  it("needs a signed-in phone", async () => {
    expect((await list(null)).status).toBe(401);
    expect((await add(null, class12)).status).toBe(401);
  });

  it("gives the level and grading names and the limit of 8; the list starts empty", async () => {
    const { token } = await fixture("meena.r@college.example.test", "9000000051");
    const j = await (await list(token)).json();
    expect(j.max).toBe(8);
    expect(j.items).toEqual([]);
    expect(j.levels.map((l: { label: string }) => l.label)).toEqual(["Class 10", "Class 12", "Diploma", "Graduation (UG)", "Post-graduation (PG)", "Doctorate", "Other"]);
    expect(j.gradings.map((g: { label: string }) => g.label)).toEqual(["Percentage", "CGPA (out of 10)", "CGPA (out of 4)", "Pass / Fail"]);
  });

  it("adds, lists (newest end year first), changes and deletes, with the web's audit rows", async () => {
    const { m, token } = await fixture("meena.r@college.example.test", "9000000052");
    const first = await add(token, class12);
    expect(first.status).toBe(201);
    const { id } = await first.json();
    expect((await add(token, { ...class12, level: "UG", institution: "Sample College of Engineering", course: "B.E.", startYear: "2025", endYear: "2029", ongoing: true, gradingSystem: "CGPA_10", score: "" })).status).toBe(201);
    let j = await (await list(token)).json();
    expect(j.items.map((e: { level: string }) => e.level)).toEqual(["UG", "CLASS_12"]);
    expect(j.items[1]).toMatchObject({ institution: "Sample Higher Secondary School", board: "State Board", course: null, startYear: 2023, endYear: 2025, score: 91.5, ongoing: false });
    expect((await change(token, id, { ...class12, score: "93" })).status).toBe(200);
    j = await (await list(token)).json();
    expect(j.items.find((e: { id: string }) => e.id === id).score).toBe(93);
    expect((await remove(token, id)).status).toBe(200);
    expect((await (await list(token)).json()).items).toHaveLength(1);
    const studentId = (await db.member.findUniqueOrThrow({ where: { id: m.id } })).studentId!;
    const actions = (await db.auditLog.findMany({ where: { entityId: studentId, action: { startsWith: "profile.education_" } }, orderBy: { createdAt: "asc" } })).map((r) => r.action);
    expect(actions).toEqual(["profile.education_add", "profile.education_add", "profile.education_update", "profile.education_delete"]);
  });

  it("refuses bad details with a message per field", async () => {
    const { token } = await fixture("meena.r@college.example.test", "9000000053");
    const r = await add(token, { ...class12, institution: "S", score: "120", startYear: "2026", endYear: "2024" });
    expect(r.status).toBe(400);
    const j = await r.json();
    expect(j.fields.score).toBe("Score can't be more than 100");
    expect(j.fields.endYear).toBe("End year is before start year");
    expect(Object.keys(j.fields)).toContain("institution");
    const noScore = await add(token, { ...class12, score: "" });
    expect((await noScore.json()).fields.score).toBe("Enter your score (or mark as ongoing)");
  });

  it("stops at 8 and never touches another student's entry", async () => {
    const one = await fixture("meena.r@college.example.test", "9000000054");
    const two = await fixture("arun.k@college.example.test", "9000000055");
    const firstId = (await (await add(one.token, class12)).json()).id;
    for (let i = 1; i < 8; i++) expect((await add(one.token, class12)).status).toBe(201);
    const over = await add(one.token, class12);
    expect(over.status).toBe(400);
    expect((await over.json()).error).toMatch(/up to 8/);
    expect((await change(two.token, firstId, class12)).status).toBe(404);
    expect((await remove(two.token, firstId)).status).toBe(404);
  });
});
