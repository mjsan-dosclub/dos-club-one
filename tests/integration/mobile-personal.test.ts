import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { GET, PUT } from "@/app/api/mobile/personal/route";

// DC-319: the student changes their personal details on the phone, with the web's own rules.
const headers = (token: string | null) => ({ "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) });
const get = (token: string | null) => GET(new Request("http://localhost/api/mobile/personal", { headers: headers(token) }));
const put = (token: string | null, body: unknown) => PUT(new Request("http://localhost/api/mobile/personal", { method: "PUT", headers: headers(token), body: JSON.stringify(body) }));

async function fixture() {
  const degree = await db.degree.upsert({ where: { nameKey: "be-mobile-personal" }, update: {}, create: { name: "B.E. Personal Test", nameKey: "be-mobile-personal", level: "UG" } });
  const dept = await db.department.upsert({ where: { nameKey: "cse-mobile-personal" }, update: {}, create: { name: "CSE Personal Test", nameKey: "cse-mobile-personal" } });
  const email = "meena.r@college.example.test";
  const m = await db.member.create({ data: { name: "Meena Ramesh", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), mobile: "9000000091", college: "Sample College of Engineering", yearOfStudy: "2nd year", courseStartYear: 2025, passOutYear: 2029, degreeId: degree.id, departmentId: dept.id } });
  const token = await createMemberSession(m.id, { ttlMs: MOBILE_SESSION_MS });
  return { m, token };
}

const details = { gender: "FEMALE", dateOfBirth: "2004-06-15", city: "Chennai", state: "Tamil Nadu", hometown: "Madurai", languages: [{ name: "English", read: true, write: true, speak: true }, { name: "Tamil", read: true, write: false, speak: true }] };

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

describe("mobile personal details", () => {
  it("needs a signed-in phone", async () => {
    expect((await get(null)).status).toBe(401);
    expect((await put(null, details)).status).toBe(401);
  });

  it("gives the gender names, the DOS Club records and empty details to start", async () => {
    const { token } = await fixture();
    const j = await (await get(token)).json();
    expect(j.genders.map((g: { label: string }) => g.label)).toEqual(["Male", "Female", "Other", "Prefer not to say"]);
    expect(j.records).toMatchObject({ name: "Meena Ramesh", email: "meena.r@college.example.test", mobile: "9000000091", graduating: 2029 });
    expect(j.personal).toMatchObject({ gender: null, dateOfBirth: null, city: null, state: null, hometown: null, languages: [] });
  });

  it("saves and reads back, with the web's audit row; empty text clears a field", async () => {
    const { m, token } = await fixture();
    expect((await put(token, details)).status).toBe(200);
    let j = await (await get(token)).json();
    expect(j.personal).toMatchObject({ gender: "FEMALE", dateOfBirth: "2004-06-15", city: "Chennai", state: "Tamil Nadu", hometown: "Madurai" });
    expect(j.personal.languages).toEqual(details.languages);
    expect((await put(token, { ...details, gender: "", city: "", languages: [] })).status).toBe(200);
    j = await (await get(token)).json();
    expect(j.personal).toMatchObject({ gender: null, city: null, languages: [] });
    const studentId = (await db.member.findUniqueOrThrow({ where: { id: m.id } })).studentId!;
    const rows = await db.auditLog.findMany({ where: { entityId: studentId, action: "profile.personal" } });
    expect(rows).toHaveLength(2);
  });

  it("refuses bad details with a message per field, and the web's age check", async () => {
    const { token } = await fixture();
    const r = await put(token, { ...details, gender: "ROBOT", languages: [{ name: "E", read: true, write: true, speak: true }] });
    expect(r.status).toBe(400);
    const j = await r.json();
    expect(j.fields.gender).toBeTruthy();
    expect(Object.keys(j.fields).some((k) => k.startsWith("languages"))).toBe(true);
    const age = await put(token, { ...details, dateOfBirth: "1950-01-01" });
    expect(age.status).toBe(400);
    expect((await age.json()).fields.dateOfBirth).toBe("Age looks wrong");
  });

  it("changes nothing of the DOS Club records", async () => {
    const { token } = await fixture();
    await put(token, { ...details, name: "Someone Else" });
    const j = await (await get(token)).json();
    expect(j.records.name).toBe("Meena Ramesh");
  });
});
