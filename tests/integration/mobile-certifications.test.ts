import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { GET, POST } from "@/app/api/mobile/profile-lists/[kind]/route";
import { PUT, DELETE } from "@/app/api/mobile/profile-lists/[kind]/[id]/route";

// DC-317: Certifications edited on the phone, with the web's own rules.
const headers = (token: string | null) => ({ "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) });
const list = (token: string | null) => GET(new Request("http://localhost/api/mobile/profile-lists/certifications", { headers: headers(token) }), { params: Promise.resolve({ kind: "certifications" }) });
const add = (token: string | null, body: unknown) => POST(new Request("http://localhost/api/mobile/profile-lists/certifications", { method: "POST", headers: headers(token), body: JSON.stringify(body) }), { params: Promise.resolve({ kind: "certifications" }) });
const change = (token: string | null, id: string, body: unknown) => PUT(new Request("http://localhost/api/mobile/profile-lists/certifications/" + id, { method: "PUT", headers: headers(token), body: JSON.stringify(body) }), { params: Promise.resolve({ kind: "certifications", id }) });
const remove = (token: string | null, id: string) => DELETE(new Request("http://localhost/api/mobile/profile-lists/certifications/" + id, { method: "DELETE", headers: headers(token) }), { params: Promise.resolve({ kind: "certifications", id }) });

async function fixture(email: string, mobile: string) {
  const degree = await db.degree.upsert({ where: { nameKey: "be-mobile-cert" }, update: {}, create: { name: "B.E. Cert Test", nameKey: "be-mobile-cert", level: "UG" } });
  const dept = await db.department.upsert({ where: { nameKey: "cse-mobile-cert" }, update: {}, create: { name: "CSE Cert Test", nameKey: "cse-mobile-cert" } });
  const m = await db.member.create({ data: { name: "Meena Ramesh", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), mobile, college: "Sample College of Engineering", yearOfStudy: "2nd year", courseStartYear: 2025, passOutYear: 2029, degreeId: degree.id, departmentId: dept.id } });
  const token = await createMemberSession(m.id, { ttlMs: MOBILE_SESSION_MS });
  return { m, token };
}

const cert = { name: "Cloud Practitioner", issuer: "AWS", issueDate: "2026-03-15", expiryDate: "2029-03-15", noExpiry: false, credentialId: "ABC-123", url: "https://example.test/verify/abc", skillCodes: [] as string[] };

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

describe("mobile certifications", () => {
  it("needs a signed-in phone", async () => {
    expect((await list(null)).status).toBe(401);
    expect((await add(null, cert)).status).toBe(401);
  });

  it("gives the limit of 20 and the catalog; the list starts empty", async () => {
    const { token } = await fixture("meena.r@college.example.test", "9000000071");
    const j = await (await list(token)).json();
    expect(j.max).toBe(20);
    expect(j.items).toEqual([]);
    expect(j.catalog.length).toBeGreaterThan(10);
  });

  it("adds, lists (newest issue date first), changes and deletes, with the web's audit rows", async () => {
    const { m, token } = await fixture("meena.r@college.example.test", "9000000072");
    const [a] = await db.ontSkill.findMany({ where: { isActive: true }, take: 1, orderBy: { code: "asc" } });
    const first = await add(token, { ...cert, skillCodes: [a.code] });
    expect(first.status).toBe(201);
    const { id } = await first.json();
    expect((await add(token, { ...cert, name: "Newer course", issuer: "NPTEL", issueDate: "2026-11-01", expiryDate: "", noExpiry: true, credentialId: "", url: "" })).status).toBe(201);
    let j = await (await list(token)).json();
    expect(j.items.map((c: { name: string }) => c.name)).toEqual(["Newer course", "Cloud Practitioner"]);
    expect(j.items[0]).toMatchObject({ issueDate: "2026-11-01", expiryDate: null, noExpiry: true, credentialId: null, url: null });
    expect(j.items[1]).toMatchObject({ issuer: "AWS", issueDate: "2026-03-15", expiryDate: "2029-03-15", credentialId: "ABC-123", skillCodes: [a.code] });
    expect((await change(token, id, { ...cert, credentialId: "XYZ-789" })).status).toBe(200);
    j = await (await list(token)).json();
    expect(j.items.find((c: { id: string }) => c.id === id).credentialId).toBe("XYZ-789");
    expect((await remove(token, id)).status).toBe(200);
    expect((await (await list(token)).json()).items).toHaveLength(1);
    const studentId = (await db.member.findUniqueOrThrow({ where: { id: m.id } })).studentId!;
    const actions = (await db.auditLog.findMany({ where: { entityId: studentId, action: { startsWith: "profile.certifications_" } }, orderBy: { createdAt: "asc" } })).map((r) => r.action);
    expect(actions).toEqual(["profile.certifications_add", "profile.certifications_add", "profile.certifications_update", "profile.certifications_delete"]);
  });

  it("refuses bad details with a message per field", async () => {
    const { token } = await fixture("meena.r@college.example.test", "9000000073");
    const r = await add(token, { ...cert, name: "A", issuer: "", url: "not a link", issueDate: "2026-02-31" });
    expect(r.status).toBe(400);
    const j = await r.json();
    expect(Object.keys(j.fields).sort()).toEqual(["issueDate", "issuer", "name", "url"]);
    expect(j.fields.issueDate).toBe("Date does not exist");
    const order = await add(token, { ...cert, issueDate: "2026-06-01", expiryDate: "2026-01-01" }); // the order is checked once the other fields are valid, as on the web
    expect((await order.json()).fields.expiryDate).toBe("Expiry is before issue date");
  });

  it("stops at 20 and never touches another student's entry", async () => {
    const one = await fixture("meena.r@college.example.test", "9000000074");
    const two = await fixture("arun.k@college.example.test", "9000000075");
    const firstId = (await (await add(one.token, cert)).json()).id;
    for (let i = 1; i < 20; i++) expect((await add(one.token, cert)).status).toBe(201);
    const over = await add(one.token, cert);
    expect(over.status).toBe(400);
    expect((await over.json()).error).toMatch(/up to 20/);
    expect((await change(two.token, firstId, cert)).status).toBe(404);
    expect((await remove(two.token, firstId)).status).toBe(404);
  });
});
