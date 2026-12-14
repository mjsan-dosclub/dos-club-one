import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { GET, PUT } from "@/app/api/mobile/about/route";

// DC-320: the student changes their headline and summary on the phone, with the web's own rules.
const headers = (token: string | null) => ({ "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) });
const get = (token: string | null) => GET(new Request("http://localhost/api/mobile/about", { headers: headers(token) }));
const put = (token: string | null, body: unknown) => PUT(new Request("http://localhost/api/mobile/about", { method: "PUT", headers: headers(token), body: JSON.stringify(body) }));

async function fixture() {
  const degree = await db.degree.upsert({ where: { nameKey: "be-mobile-about" }, update: {}, create: { name: "B.E. About Test", nameKey: "be-mobile-about", level: "UG" } });
  const dept = await db.department.upsert({ where: { nameKey: "cse-mobile-about" }, update: {}, create: { name: "CSE About Test", nameKey: "cse-mobile-about" } });
  const email = "meena.r@college.example.test";
  const m = await db.member.create({ data: { name: "Meena Ramesh", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), mobile: "9000000095", college: "Sample College of Engineering", yearOfStudy: "2nd year", courseStartYear: 2025, passOutYear: 2029, degreeId: degree.id, departmentId: dept.id } });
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

describe("mobile headline and summary", () => {
  it("needs a signed-in phone", async () => {
    expect((await get(null)).status).toBe(401);
    expect((await put(null, { headline: "x", summary: "y" })).status).toBe(401);
  });

  it("starts empty and gives the limits", async () => {
    const { token } = await fixture();
    expect(await (await get(token)).json()).toEqual({ headline: null, summary: null, maxHeadline: 250, maxSummary: 2000 });
  });

  it("saves and reads back, with the web's audit row; empty text clears a field", async () => {
    const { m, token } = await fixture();
    const body = { headline: "Final-year CSE student skilled in Python, cloud and DevOps", summary: "I build small tools for my college club." };
    expect((await put(token, body)).status).toBe(200);
    expect(await (await get(token)).json()).toMatchObject(body);
    expect((await put(token, { headline: "", summary: "" })).status).toBe(200);
    expect(await (await get(token)).json()).toMatchObject({ headline: null, summary: null });
    const studentId = (await db.member.findUniqueOrThrow({ where: { id: m.id } })).studentId!;
    expect(await db.auditLog.count({ where: { entityId: studentId, action: "profile.about" } })).toBe(2);
  });

  it("refuses text that is too long, with a message per field", async () => {
    const { token } = await fixture();
    const r = await put(token, { headline: "h".repeat(251), summary: "s".repeat(2001) });
    expect(r.status).toBe(400);
    const j = await r.json();
    expect(Object.keys(j.fields).sort()).toEqual(["headline", "summary"]);
  });

  it("touches only the student's own details", async () => {
    const one = await fixture();
    await put(one.token, { headline: "Mine", summary: "" });
    const email = "arun.k@college.example.test";
    const m2 = await db.member.create({ data: { name: "Arun K", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), mobile: "9000000096", college: "Sample College of Engineering", yearOfStudy: "2nd year", courseStartYear: 2025, passOutYear: 2029, degreeId: (await db.degree.findFirstOrThrow({ where: { nameKey: "be-mobile-about" } })).id, departmentId: (await db.department.findFirstOrThrow({ where: { nameKey: "cse-mobile-about" } })).id } });
    const t2 = await createMemberSession(m2.id, { ttlMs: MOBILE_SESSION_MS });
    expect((await (await get(t2)).json()).headline).toBeNull();
  });
});
