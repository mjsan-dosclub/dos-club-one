import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail, type ProviderProfile } from "@/server/identity/resolve";
import { signInWithProfile } from "@/server/identity/service";
import { completeTakeover, describeActiveSession, readTakeoverTicket, sessionEndReason, resolveMemberSession } from "@/server/identity/session";
import { completeProfileYears, registerMember } from "@/server/identity/register";
import { ensureStudentForMember } from "@/server/member-student";
import { profileComplete, YEAR_OPTIONS } from "@/lib/validation/member";

const prof = (o: Partial<ProviderProfile> = {}): ProviderProfile => ({ provider: "google", providerUserId: "g-1", email: "asha@college.example.test", emailVerified: true, ...o });
const CHROME_WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const SAFARI_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";

const D = { deg: "", dep: "" };
async function member() {
  return db.member.create({ data: { name: "Asha Test", email: "asha@college.example.test", emailKey: normaliseEmail("asha@college.example.test") } });
}

beforeEach(async () => {
  D.deg = (await db.degree.upsert({ where: { nameKey: "sess-degree" }, create: { name: "Session Degree", nameKey: "sess-degree", level: "UG" }, update: { isActive: true } })).id;
  D.dep = (await db.department.upsert({ where: { nameKey: "computer science" }, create: { name: "Computer Science", nameKey: "computer science" }, update: { isActive: true } })).id;
  await db.$executeRawUnsafe(`TRUNCATE one.member_sessions, one.invites, one.identity_links, one.members CASCADE`);
  await db.student.deleteMany(); // registration now makes a Student record (DC-240); start each test without leftovers
});

describe("one device at a time (canvas 07-Session, 06 'Signed in elsewhere')", () => {
  it("I11 a second sign-in does not replace the first: it asks first and returns a takeover ticket, no session", async () => {
    const m = await member();
    const first = await signInWithProfile(prof(), null, { userAgent: CHROME_WIN });
    expect(first.sessionToken).toBeTruthy();
    const second = await signInWithProfile(prof(), null, { userAgent: SAFARI_MAC });
    expect(second.sessionToken).toBeUndefined();
    expect(second.takeoverTicket).toBeTruthy();
    expect((await resolveMemberSession(first.sessionToken))?.memberId).toBe(m.id); // first device still works
    expect(readTakeoverTicket(second.takeoverTicket!)).toBe(m.id);
  });

  it("I11 the prompt describes the other device by browser and system and when it was last active", async () => {
    const m = await member();
    await signInWithProfile(prof(), null, { userAgent: CHROME_WIN });
    const d = await describeActiveSession(m.id);
    expect(d?.device).toBe("Chrome on Windows");
    expect(d?.lastActiveAt).toBeInstanceOf(Date);
  });

  it("I11 'Continue here' ends the other device and that device is told it was signed out elsewhere, with the time", async () => {
    const m = await member();
    const first = await signInWithProfile(prof(), null, { userAgent: CHROME_WIN });
    const second = await signInWithProfile(prof(), null, { userAgent: SAFARI_MAC });
    const memberId = readTakeoverTicket(second.takeoverTicket!)!;
    const token = await completeTakeover(memberId, { userAgent: SAFARI_MAC });
    expect((await resolveMemberSession(first.sessionToken))).toBeNull();
    expect((await resolveMemberSession(token))?.memberId).toBe(m.id);
    const why = await sessionEndReason(first.sessionToken);
    expect(why?.kind).toBe("replaced");
    expect(why?.at).toBeInstanceOf(Date);
    expect(await sessionEndReason("never-issued-token")).toBeNull();
    expect(await db.memberSession.count({ where: { memberId: m.id } })).toBe(1);
  });

  it("I11 a tampered or expired takeover ticket is refused", async () => {
    await member();
    await signInWithProfile(prof(), null, { userAgent: CHROME_WIN });
    const second = await signInWithProfile(prof(), null, { userAgent: SAFARI_MAC });
    expect(readTakeoverTicket(second.takeoverTicket!.slice(0, -3) + "xyz")).toBeNull();
    expect(readTakeoverTicket("garbage")).toBeNull();
    expect(readTakeoverTicket(second.takeoverTicket!, new Date(Date.now() + 6 * 60 * 1000))).toBeNull();
  });

  it("I11 an expired old session does not block a new sign-in", async () => {
    const m = await member();
    await signInWithProfile(prof(), null, { userAgent: CHROME_WIN });
    await db.memberSession.update({ where: { memberId_kind: { memberId: m.id, kind: "WEB" } }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const again = await signInWithProfile(prof(), null, { userAgent: SAFARI_MAC });
    expect(again.sessionToken).toBeTruthy();
    expect(again.takeoverTicket).toBeUndefined();
  });
});

describe("first-time registration (canvas 02-FirstTime)", () => {
  const form = { fullName: "Asha Kumar", mobile: "9000012345", yearOfStudy: YEAR_OPTIONS[1], courseStartYear: 2026, passOutYear: 2030, get degreeId() { return D.deg; }, get departmentId() { return D.dep; }, college: "Sample College of Engineering", whatsappOptIn: true, consent: true };

  it("REG saves the details once, records consent and marks the member registered", async () => {
    const m = await member();
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).registeredAt).toBeNull();
    const r = await registerMember(m.id, form);
    expect(r.ok).toBe(true);
    const saved = await db.member.findUniqueOrThrow({ where: { id: m.id } });
    expect(saved).toMatchObject({ name: "Asha Kumar", mobile: "9000012345", yearOfStudy: YEAR_OPTIONS[1], whatsappOptIn: true });
    expect(saved.registeredAt).not.toBeNull();
    expect(saved.consentedAt).not.toBeNull();
    expect(saved.email).toBe("asha@college.example.test"); // email comes from the sign-in account and cannot change
  });

  it("REG invalid input saves nothing and returns field errors", async () => {
    const m = await member();
    const r = await registerMember(m.id, { ...form, mobile: "123", consent: false });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["consent", "mobile"]);
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).registeredAt).toBeNull();
  });

  it("REG Passed out is refused for a college chapter student and accepted for a member with no college chapter (DC-066)", async () => {
    const ch = await db.chapter.create({ data: { kind: "COLLEGE", name: "Sample College", seats: 5, startsOn: new Date("2026-11-01T00:00:00Z"), endsOn: new Date("2027-10-31T00:00:00Z") } });
    const inCollege = await db.member.create({ data: { name: "C", email: "c@college.example.test", emailKey: normaliseEmail("c@college.example.test"), chapterId: ch.id } });
    const refused = await registerMember(inCollege.id, { ...form, yearOfStudy: "Passed out" });
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.errors.yearOfStudy).toBeTruthy();
    expect((await registerMember(inCollege.id, { ...form, yearOfStudy: "4th year" })).ok).toBe(true);
    expect((await db.member.findUniqueOrThrow({ where: { id: inCollege.id } })).college).toBe("Sample College"); // the chapter's name, not the form's text (DC-225)
    const b2c = await member();
    expect((await registerMember(b2c.id, { ...form, mobile: "9000055555", yearOfStudy: "Passed out", courseStartYear: 2020, passOutYear: 2024 })).ok).toBe(true);
  });

  it("REG registering twice is refused: it is one time only", async () => {
    const m = await member();
    await registerMember(m.id, form);
    const again = await registerMember(m.id, { ...form, fullName: "Someone Else" });
    expect(again.ok).toBe(false);
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).name).toBe("Asha Kumar");
  });

  it("REG a deactivated member cannot register", async () => {
    const m = await member();
    await db.member.update({ where: { id: m.id }, data: { status: "DEACTIVATED" } });
    expect((await registerMember(m.id, form)).ok).toBe(false);
  });
});

describe("mandatory profile years (DC-069, DC-070)", () => {
  const base = { get degreeId() { return D.deg; }, get departmentId() { return D.dep; }, fullName: "Asha Kumar", mobile: "9000012345", yearOfStudy: "1st year", college: "Sample College", whatsappOptIn: false, consent: true };

  it("PRO01 registration needs both years, and the passing-out year cannot be before the start year", async () => {
    const m = await member();
    const none = await registerMember(m.id, base);
    expect(none.ok).toBe(false);
    if (!none.ok) expect(Object.keys(none.errors).sort()).toEqual(["courseStartYear", "passOutYear"]);
    const back = await registerMember(m.id, { ...base, courseStartYear: 2030, passOutYear: 2026 });
    expect(back.ok).toBe(false);
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).registeredAt).toBeNull();
    expect((await registerMember(m.id, { ...base, courseStartYear: 2026, passOutYear: 2030 })).ok).toBe(true);
    expect(await db.member.findUniqueOrThrow({ where: { id: m.id } })).toMatchObject({ courseStartYear: 2026, passOutYear: 2030 });
  });

  it("PRO04 years must be within five years back and five years ahead of this year (DC-071)", async () => {
    const y = new Date().getFullYear();
    const m = await member();
    const tooOld = await registerMember(m.id, { ...base, courseStartYear: y - 6, passOutYear: y });
    expect(tooOld.ok).toBe(false);
    if (!tooOld.ok) expect(tooOld.errors.courseStartYear).toContain(`${y - 5}`);
    const tooFar = await registerMember(m.id, { ...base, courseStartYear: y, passOutYear: y + 6 });
    expect(tooFar.ok).toBe(false);
    expect((await registerMember(m.id, { ...base, courseStartYear: y - 5, passOutYear: y + 5 })).ok).toBe(true);
  });

  it("PRO02 a registered student without years is not complete; saving the two years opens the gate, and only once", async () => {
    const m = await db.member.create({ data: { name: "Old", email: "old@college.example.test", emailKey: normaliseEmail("old@college.example.test"), registeredAt: new Date() } });
    expect(profileComplete(await db.member.findUniqueOrThrow({ where: { id: m.id } }))).toBe(false);
    const more = { mobile: "9000012345", college: "Sample College" };
    expect((await completeProfileYears(m.id, { courseStartYear: 2026, degreeId: D.deg, departmentId: D.dep, ...more })).ok).toBe(false);
    expect((await completeProfileYears(m.id, { courseStartYear: 2026, passOutYear: 2030, degreeId: D.deg, departmentId: D.dep, ...more })).ok).toBe(true);
    expect(profileComplete(await db.member.findUniqueOrThrow({ where: { id: m.id } }))).toBe(true);
    expect((await completeProfileYears(m.id, { courseStartYear: 2026, passOutYear: 2030, degreeId: D.deg, departmentId: D.dep, ...more })).ok).toBe(false);
  });

  it("PRO06 a registered student with years but no mobile or college is not complete; the form collects them, and a mobile used by another student is refused here, not later as a 500", async () => {
    if (!(await db.studentStatus.findFirst({ where: { isDefault: true } }))) await db.studentStatus.create({ data: { name: "Active", nameKey: "active-test", isDefault: true } });
    const other = await db.member.create({ data: { name: "Other", email: "other@college.example.test", emailKey: normaliseEmail("other@college.example.test"), mobile: "9000088888", college: "Sample College", registeredAt: new Date(), courseStartYear: 2026, passOutYear: 2030, degreeId: D.deg, departmentId: D.dep } });
    await ensureStudentForMember(other.id);
    const m = await db.member.create({ data: { name: "Old", email: "old2@college.example.test", emailKey: normaliseEmail("old2@college.example.test"), registeredAt: new Date(), courseStartYear: 2026, passOutYear: 2030, degreeId: D.deg, departmentId: D.dep } });
    expect(profileComplete(await db.member.findUniqueOrThrow({ where: { id: m.id } }))).toBe(false);
    const years = { courseStartYear: 2026, passOutYear: 2030, degreeId: D.deg, departmentId: D.dep, college: "Sample College" };
    const bad = await completeProfileYears(m.id, { ...years, mobile: "12345" });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors.mobile).toBeTruthy();
    const noCollege = await completeProfileYears(m.id, { ...years, college: "", mobile: "9000099999" });
    expect(noCollege.ok).toBe(false);
    if (!noCollege.ok) expect(noCollege.errors.college).toBeTruthy();
    const dup = await completeProfileYears(m.id, { ...years, mobile: "9000088888" });
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.errors.mobile).toMatch(/already used/i);
    expect((await completeProfileYears(m.id, { ...years, mobile: "9000099999" })).ok).toBe(true);
    expect(profileComplete(await db.member.findUniqueOrThrow({ where: { id: m.id } }))).toBe(true);
    await expect(ensureStudentForMember(m.id)).resolves.toBeTruthy(); // the Skills record can now always be made
  });

  it("PRO08 a start year that is not before the passing-out year is reported together with the other missing fields, not only after they are fixed (DC-242)", async () => {
    const m = await member();
    const r = await registerMember(m.id, { ...base, degreeId: "", departmentId: "", consent: false, courseStartYear: 2026, passOutYear: 2025 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toMatchObject({ degreeId: expect.any(String), courseStartYear: "Start year must be before the passing-out year" });
    const old = await db.member.create({ data: { name: "Old", email: "old8@college.example.test", emailKey: normaliseEmail("old8@college.example.test"), registeredAt: new Date() } });
    const d = await completeProfileYears(old.id, { courseStartYear: 2026, passOutYear: 2026, degreeId: "", departmentId: "", college: "", mobile: "9000077788" });
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.errors.courseStartYear).toBe("Start year must be before the passing-out year");
  });

  it("PRO07 finishing registration (or the details form) creates the student's record at once, so the Students list matches the members", async () => {
    if (!(await db.studentStatus.findFirst({ where: { isDefault: true } }))) await db.studentStatus.create({ data: { name: "Active", nameKey: "active-test", isDefault: true } });
    const m = await member();
    expect(await db.student.count()).toBe(0);
    expect((await registerMember(m.id, { ...base, courseStartYear: 2026, passOutYear: 2030 })).ok).toBe(true);
    const after = await db.member.findUniqueOrThrow({ where: { id: m.id } });
    expect(after.studentId).toBeTruthy();
    expect(await db.student.count()).toBe(1);
    // a registered member who only lacked details gets the record when the details form is saved
    const old = await db.member.create({ data: { name: "Old", email: "old3@college.example.test", emailKey: normaliseEmail("old3@college.example.test"), registeredAt: new Date(), courseStartYear: 2026, passOutYear: 2030, degreeId: D.deg, departmentId: D.dep } });
    expect((await completeProfileYears(old.id, { courseStartYear: 2026, passOutYear: 2030, degreeId: D.deg, departmentId: D.dep, college: "Sample College", mobile: "9000077771" })).ok).toBe(true);
    expect((await db.member.findUniqueOrThrow({ where: { id: old.id } })).studentId).toBeTruthy();
    expect(await db.student.count()).toBe(2);
  });

  it("PRO05 degree and department must be real, active masters", async () => {
    const m = await member();
    const r = await registerMember(m.id, { ...base, courseStartYear: 2026, passOutYear: 2030, degreeId: "not-a-degree" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.degreeId).toBeTruthy();
    const missing = await registerMember(m.id, { ...base, courseStartYear: 2026, passOutYear: 2030, degreeId: "" });
    expect(missing.ok).toBe(false);
  });

  it("PRO03 a member who has not registered is not complete", async () => {
    const m = await member();
    expect(profileComplete(await db.member.findUniqueOrThrow({ where: { id: m.id } }))).toBe(false);
  });
});
