import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { mobileProfile } from "@/server/mobile/profile";
import { GET, PUT } from "@/app/api/mobile/profile/route";

// Board M30 (My profile), DC-293.
const put = (token: string | null, body: unknown) =>
  PUT(new Request("http://localhost/api/mobile/profile", { method: "PUT", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }));
const get = (token: string | null) => GET(new Request("http://localhost/api/mobile/profile", { headers: token ? { authorization: `Bearer ${token}` } : {} }));

async function fixture(email = "meena.r@college.example.test", mobile = "9000000001") {
  const degree = await db.degree.upsert({ where: { nameKey: "be-mobile-test" }, update: {}, create: { name: "B.E.", nameKey: "be-mobile-test", level: "UG" } });
  const dept = await db.department.upsert({ where: { nameKey: "cse-mobile-test" }, update: {}, create: { name: "Computer Science and Engineering", nameKey: "cse-mobile-test" } });
  const m = await db.member.create({ data: { name: "Meena Ramesh", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), mobile, college: "Sample College of Engineering", yearOfStudy: "2nd year", courseStartYear: 2026, passOutYear: 2030, degreeId: degree.id, departmentId: dept.id } });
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

describe("mobile profile", () => {
  it("returns the board's fields; links are empty before the student has added them", async () => {
    const { m } = await fixture();
    const p = await mobileProfile(m.id);
    expect(p).toMatchObject({ name: "Meena Ramesh", email: "meena.r@college.example.test", mobile: "9000000001", college: "Sample College of Engineering", yearOfStudy: "2nd year", passOutYear: 2030, degree: "B.E.", department: "Computer Science and Engineering", linkedinUrl: null, githubUrl: null, whatsappOptIn: false });
  });

  it("saves mobile, LinkedIn, GitHub and the WhatsApp choice, and the web profile sees the same links", async () => {
    const { m, token } = await fixture();
    const r = await put(token, { mobile: "9000000002", linkedinUrl: "https://linkedin.com/in/example", githubUrl: "https://github.com/example", whatsappOptIn: true });
    expect(r.status).toBe(200);
    const p = await mobileProfile(m.id);
    expect(p).toMatchObject({ mobile: "9000000002", linkedinUrl: "https://linkedin.com/in/example", githubUrl: "https://github.com/example", whatsappOptIn: true });
    const s = await db.student.findFirstOrThrow({ where: { email: { equals: m.email, mode: "insensitive" } } });
    expect(s.linkedinUrl).toBe("https://linkedin.com/in/example");
    expect(s.phone).toBe("9000000002");
    expect(await db.auditLog.count({ where: { action: "mobile.profile", entityId: m.id } })).toBe(1);
  });

  it("refuses a bad mobile number, a link on the wrong site, and a missing LinkedIn, naming the field", async () => {
    const { token } = await fixture();
    const ok = { mobile: "9000000001", linkedinUrl: "https://linkedin.com/in/x", githubUrl: "https://github.com/x", whatsappOptIn: false };
    for (const [field, bad] of [["mobile", { mobile: "12345" }], ["linkedinUrl", { linkedinUrl: "https://example.com/x" }], ["linkedinUrl", { linkedinUrl: "" }], ["githubUrl", { githubUrl: "https://example.com/x" }]] as const) {
      const r = await put(token, { ...ok, ...bad });
      expect(r.status, field).toBe(400);
      expect(Object.keys((await r.json()).fields), field).toContain(field);
    }
  });

  it("GitHub is optional: saving with it empty works and clears an earlier one", async () => {
    const { m, token } = await fixture();
    const base = { mobile: "9000000001", linkedinUrl: "https://linkedin.com/in/x", whatsappOptIn: false };
    expect((await put(token, { ...base, githubUrl: "https://github.com/x" })).status).toBe(200);
    expect((await mobileProfile(m.id)).githubUrl).toBe("https://github.com/x");
    expect((await put(token, { ...base, githubUrl: "" })).status).toBe(200);
    expect((await put(token, base)).status).toBe(200);
    expect((await mobileProfile(m.id)).githubUrl).toBeNull();
  });

  it("refuses a mobile number another student already uses", async () => {
    const { token } = await fixture();
    await fixture("other@college.example.test", "9000000009");
    const r = await put(token, { mobile: "9000000009", linkedinUrl: "https://linkedin.com/in/x", githubUrl: "https://github.com/x", whatsappOptIn: false });
    expect(r.status).toBe(400);
    expect((await r.json()).fields.mobile).toMatch(/already used/);
  });

  it("ignores name, email and college sent by the phone and answers 401 without a session", async () => {
    const { m, token } = await fixture();
    const r = await put(token, { mobile: "9000000001", linkedinUrl: "https://linkedin.com/in/x", githubUrl: "https://github.com/x", whatsappOptIn: false, name: "Changed", email: "x@example.test", college: "Elsewhere" });
    expect(r.status).toBe(400);
    const same = await db.member.findUniqueOrThrow({ where: { id: m.id } });
    expect([same.name, same.college]).toEqual(["Meena Ramesh", "Sample College of Engineering"]);
    expect((await get(null)).status).toBe(401);
    expect((await put(null, {})).status).toBe(401);
    const g = await get(token);
    expect(g.headers.get("cache-control")).toBe("no-store");
  });
});
