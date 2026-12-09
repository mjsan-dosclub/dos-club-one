import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { registerMember } from "@/server/identity/register";
import { resetRegistration } from "@/server/registration-reset";
import type { SessionAdmin } from "@/server/auth/session";
import type { EmailMessage } from "@/server/email/send";
import { makeAdmin, resetData } from "../helpers";

const live = { production: true, zoomTestAllowlist: [] } as never;
const asAdmin = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
let n = 0;
const rec = () => { const sent: EmailMessage[] = []; return { sent, mail: async (m: EmailMessage) => { sent.push(m); return { ok: true as const, provider: "ses" as const, id: `rst-${++n}-${Date.now()}` }; } }; };
let degreeId = "", departmentId = "";
const form = () => ({ fullName: "Asha Kumar", mobile: "9000033331", yearOfStudy: "1st year", college: "Sample College", whatsappOptIn: false, consent: true, courseStartYear: new Date().getFullYear(), passOutYear: new Date().getFullYear() + 4, degreeId, departmentId });

beforeEach(async () => {
  await resetData();
  await db.member.deleteMany();
  await db.student.deleteMany({ where: { phone: { in: ["9000033331", "9000033332"] } } });
  degreeId = (await db.degree.upsert({ where: { nameKey: "rst-degree" }, create: { name: "Rst", nameKey: "rst-degree", level: "UG" }, update: {} })).id;
  departmentId = (await db.department.upsert({ where: { nameKey: "rst-dep" }, create: { name: "Rst Dep", nameKey: "rst-dep" }, update: {} })).id;
  if (!(await db.studentStatus.findFirst({ where: { isDefault: true } }))) await db.studentStatus.create({ data: { name: "Active", nameKey: "active-test", isDefault: true } });
});

async function registered() {
  const m = await db.member.create({ data: { name: "Asha", email: "asha@college.example.test", emailKey: normaliseEmail("asha@college.example.test"), status: "ACTIVE" } });
  expect((await registerMember(m.id, form())).ok).toBe(true);
  return db.member.findUniqueOrThrow({ where: { id: m.id } });
}

describe("Reset a student's registration (DC-248)", () => {
  it("RST01 Super Admin and Admin can reset: the first-time form opens again with the old answers, the student record stays, an audit row and an email follow; Viewer and a not-registered member are refused", async () => {
    const m = await registered();
    expect(m.studentId).toBeTruthy();
    const viewer = (await makeAdmin("VIEWER")).admin;
    await expect(resetRegistration(m.id, asAdmin(viewer), {}, {})).rejects.toMatchObject({ status: 403 });
    const admin = (await makeAdmin("ADMIN")).admin;
    const r = rec();
    await resetRegistration(m.id, asAdmin(admin), { ip: "1.2.3.4" }, { mail: r.mail, flags: live, origin: "https://one.example.test" });
    const after = await db.member.findUniqueOrThrow({ where: { id: m.id } });
    expect(after.registeredAt).toBeNull();
    expect(after.studentId).toBe(m.studentId); // the student keeps their record and code
    expect(after).toMatchObject({ mobile: "9000033331", college: "Sample College", degreeId, departmentId }); // answers kept so the form is prefilled
    expect(await db.student.count({ where: { id: m.studentId! } })).toBe(1);
    expect(await db.auditLog.count({ where: { action: "student.registration_reset", entityId: m.id, actorId: admin.id } })).toBe(1);
    expect(r.sent).toHaveLength(1);
    expect(r.sent[0]!.to.email).toBe("asha@college.example.test");
    expect(r.sent[0]!.text).toContain("registration step");
    expect(r.sent[0]!.text).toContain("https://one.example.test/sign-in");
    await expect(resetRegistration(m.id, asAdmin((await makeAdmin("SUPER_ADMIN")).admin), {}, { mail: r.mail, flags: live })).rejects.toMatchObject({ status: 409 }); // already waiting to register
    const fresh = await db.member.create({ data: { name: "New", email: "new@college.example.test", emailKey: normaliseEmail("new@college.example.test"), status: "ACTIVE" } });
    await expect(resetRegistration(fresh.id, asAdmin(admin), {}, {})).rejects.toMatchObject({ status: 409 });
  });

  it("RST02 a failed email does not undo the reset; refilling updates the same student record and registers again", async () => {
    const m = await registered();
    const admin = (await makeAdmin("SUPER_ADMIN")).admin;
    await resetRegistration(m.id, asAdmin(admin), {}, { mail: async () => { throw new Error("smtp down"); }, flags: live });
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).registeredAt).toBeNull();
    const again = await registerMember(m.id, { ...form(), fullName: "Asha K Corrected", mobile: "9000033332", courseStartYear: new Date().getFullYear() - 1 }); // the passing-out year stays locked: it decides the price, so only Super Admin changes it, with a reason
    expect(again.ok).toBe(true);
    const after = await db.member.findUniqueOrThrow({ where: { id: m.id } });
    expect(after.registeredAt).not.toBeNull();
    expect(after.studentId).toBe(m.studentId);
    const s = await db.student.findUniqueOrThrow({ where: { id: m.studentId! } });
    expect(s).toMatchObject({ fullName: "Asha K Corrected", phone: "9000033332", graduationYear: new Date().getFullYear() + 4 });
    expect(await db.student.count({ where: { email: "asha@college.example.test" } })).toBe(1);
  });
});
