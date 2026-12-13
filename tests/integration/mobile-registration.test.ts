import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { GET, POST } from "@/app/api/mobile/registration/route";

// Board M03 (First-time registration), DC-306.
const post = (token: string | null, body: unknown) =>
  POST(new Request("http://localhost/api/mobile/registration", { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }));
const get = (token: string | null) => GET(new Request("http://localhost/api/mobile/registration", { headers: token ? { authorization: `Bearer ${token}` } : {} }));

async function fixture(opts: { registered?: boolean } = {}) {
  const degree = await db.degree.upsert({ where: { nameKey: "be-mobile-reg" }, update: {}, create: { name: "B.E. Reg Test", nameKey: "be-mobile-reg", level: "UG" } });
  const dept = await db.department.upsert({ where: { nameKey: "cse-mobile-reg" }, update: {}, create: { name: "CSE Reg Test", nameKey: "cse-mobile-reg" } });
  const email = "meena.r@college.example.test";
  const m = await db.member.create({ data: { name: "Meena Ramesh", email, emailKey: normaliseEmail(email), status: "ACTIVE", ...(opts.registered ? { registeredAt: new Date() } : {}) } });
  const token = await createMemberSession(m.id, { ttlMs: MOBILE_SESSION_MS });
  return { m, token, degree, dept };
}

const valid = (degreeId: string, departmentId: string) => ({ fullName: "Meena Ramesh", mobile: "9000000011", yearOfStudy: "2nd year", courseStartYear: 2025, passOutYear: 2029, degreeId, departmentId, college: "Sample College of Engineering", whatsappOptIn: false, consent: true });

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

describe("mobile first-time registration", () => {
  it("needs a signed-in phone", async () => {
    expect((await get(null)).status).toBe(401);
    expect((await post(null, {})).status).toBe(401);
  });

  it("gives the form its fields, the year list and the degree and department lists", async () => {
    const { token, degree, dept } = await fixture();
    const r = await get(token);
    expect(r.status).toBe(200);
    const f = await r.json();
    expect(f).toMatchObject({ state: "form", fullName: "Meena Ramesh", email: "meena.r@college.example.test", collegeLocked: false });
    expect(f.years).toContain("Passed out");
    expect(f.degrees.map((d: { id: string }) => d.id)).toContain(degree.id);
    expect(f.departments.map((d: { id: string }) => d.id)).toContain(dept.id);
  });

  it("refuses a form with problems, field by field, and saves nothing", async () => {
    const { m, token, degree, dept } = await fixture();
    const r = await post(token, { ...valid(degree.id, dept.id), mobile: "123", consent: false, fullName: "" });
    expect(r.status).toBe(422);
    const j = await r.json();
    expect(j.ok).toBe(false);
    expect(j.errors).toMatchObject({ mobile: "Enter a 10-digit mobile number", consent: "Please confirm to continue", fullName: "Enter your full name" });
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).registeredAt).toBeNull();
  });

  it("saves a valid registration once, and the form then reports complete", async () => {
    const { m, token, degree, dept } = await fixture();
    const r = await post(token, valid(degree.id, dept.id));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
    const saved = await db.member.findUniqueOrThrow({ where: { id: m.id } });
    expect(saved).toMatchObject({ mobile: "9000000011", yearOfStudy: "2nd year", courseStartYear: 2025, passOutYear: 2029, degreeId: degree.id, departmentId: dept.id });
    expect(saved.registeredAt).not.toBeNull();
    expect(await (await get(token)).json()).toEqual({ state: "complete" });
    const again = await post(token, valid(degree.id, dept.id));
    expect(again.status).toBe(422);
    expect((await again.json()).errors.form).toMatch(/already complete/);
  });

  it("a student who registered earlier and misses only the years is told to finish on the website", async () => {
    const { token } = await fixture({ registered: true });
    expect(await (await get(token)).json()).toEqual({ state: "website" });
  });
});
