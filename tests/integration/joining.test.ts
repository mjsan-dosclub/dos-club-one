import { describe, it, expect, beforeEach, vi } from "vitest";
import { db } from "@/lib/db";
import { resetData } from "../helpers";
import { handleJoiningHook, joiningSign } from "@/server/joining-webhook";
import { getRateCard } from "@/server/renewal";
import { gatewayCharge } from "@/lib/renewal";
import { termEnd, todayInIndia } from "@/lib/chapter";
import { seedDegreesAndDepartments } from "../../prisma/seed-masters";
import { joinedYearOfStudy } from "@/server/joining";
import { registerMember } from "@/server/identity/register";
import { changePassOutYear } from "@/server/member-years";
import { makeAdmin } from "../helpers";
import type { SessionAdmin } from "@/server/auth/session";
import type { EmailMessage, SendResult } from "@/server/email/send";

const HOOK_KEY = "test-joining-secret";
const ORIGIN = "https://one.example.test";
import type { RuntimeFlags } from "@/server/runtime-flags";
const live: RuntimeFlags = { environment: "production", production: true, zoomTestAllowlist: [] };
const sent: EmailMessage[] = [];
const mail = async (m: EmailMessage): Promise<SendResult> => { sent.push(m); return { ok: true, provider: "ses", id: `ses-j-${sent.length}` }; };
const total = (price: number, pct: number) => Math.round((price + gatewayCharge(price, pct)) * 100) / 100;
let card: Awaited<ReturnType<typeof getRateCard>>;
const body = (over: Record<string, unknown> = {}) => ({ paymentRef: "pay_J1", name: "Join Tester", email: "join-1@example.test", status: "YEAR_2", amountRupees: total(card.studying, card.gatewayPercent), paidOn: "2027-01-05", ...over });
const call = (b: object | string, o: { secret?: string | undefined; signature?: string | null; mailFn?: typeof mail; flags?: RuntimeFlags } = {}) => {
  const raw = typeof b === "string" ? b : JSON.stringify(b);
  return handleJoiningHook({ rawBody: raw, signature: o.signature === undefined ? joiningSign(HOOK_KEY, raw) : o.signature, secret: "secret" in o ? o.secret : HOOK_KEY }, { mail: o.mailFn ?? mail, origin: ORIGIN, flags: o.flags ?? live, now: new Date("2027-01-05T06:00:00Z") });
};

beforeEach(async () => {
  await resetData();
  await db.member.deleteMany({ where: { emailKey: { startsWith: "join-" } } });
  card = await getRateCard();
  sent.length = 0;
});

describe("an individual's joining payment from OSF (DC-210, DC-211, board 56/57)", () => {
  it("JOIN-01 refuses without the secret (503), with a bad or missing signature (401) and with a bad body (400), and creates nothing", async () => {
    expect((await call(body(), { secret: undefined })).status).toBe(503);
    expect((await call(body(), { signature: "abc" })).status).toBe(401);
    expect((await call(body(), { signature: null })).status).toBe(401);
    for (const bad of [{ paymentRef: "" }, { email: "nope" }, { status: "YEAR_9" }, { name: "A" }, { paidOn: "2027-13-01" }, { amountRupees: -1 }]) expect((await call(body(bad))).status).toBe(400);
    expect((await call("not json")).status).toBe(400);
    expect(await db.member.count({ where: { emailKey: { startsWith: "join-" } } })).toBe(0);
    expect(sent).toHaveLength(0);
  });

  it("JOIN-02 a paid joining creates the individual member, the paid membership, a 14 day invitation and one welcome email; a repeat of the same payment changes nothing and sends no second email", async () => {
    const r = await call(body());
    expect(r).toEqual({ status: 200, body: { ok: true } });
    const m = await db.member.findUniqueOrThrow({ where: { emailKey: "join-1@example.test" }, include: { renewals: true, invites: true } });
    expect(m).toMatchObject({ name: "Join Tester", status: "INVITED", chapterId: null, activatedAt: null });
    expect(m.renewals).toHaveLength(1);
    expect(m.renewals[0]).toMatchObject({ status: "PAID", tier: "STUDYING", reference: "pay_J1", termStart: new Date("2027-01-05"), termEnd: new Date(termEnd("2027-01-05")) });
    expect(Number(m.renewals[0]!.total)).toBe(total(card.studying, card.gatewayPercent));
    expect(m.invites).toHaveLength(1);
    expect(m.invites[0]!.expiresAt.getTime() - Date.parse("2027-01-05T06:00:00Z")).toBe(14 * 86_400_000);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to.email).toBe("join-1@example.test");
    expect(sent[0]!.subject).toContain("Welcome to DOS Club ONE");
    expect(sent[0]!.text).toMatch(/https:\/\/one\.example\.test\/invite\/\S+/);
    expect(sent[0]!.text).toContain(`R-${m.renewals[0]!.id.slice(0, 8).toUpperCase()}`);
    expect(await db.emailMessage.count({ where: { memberId: m.id, kind: "paid_welcome" } })).toBe(1);
    expect(await call(body())).toEqual({ status: 200, body: { ok: true } });
    expect(await db.member.count({ where: { emailKey: "join-1@example.test" } })).toBe(1);
    expect(await db.membershipRenewal.count({ where: { memberId: m.id } })).toBe(1);
    expect(sent).toHaveLength(1);
  });

  it("JOIN-03 an email that already belongs to a member is refused with 409 (also in another spelling), and nothing is created or sent", async () => {
    await db.member.create({ data: { name: "Join Existing", email: "join-2@example.test", emailKey: "join-2@example.test", status: "ACTIVE" } });
    expect((await call(body({ paymentRef: "pay_J2", email: "Join-2@Example.test" }))).status).toBe(409);
    expect(await db.membershipRenewal.count({ where: { reference: "pay_J2" } })).toBe(0);
    expect(sent).toHaveLength(0);
  });

  it("JOIN-04 a different amount is accepted and flagged in the audit log; passed out gets the passed out tier of the matching price", async () => {
    expect((await call(body({ paymentRef: "pay_J3", email: "join-3@example.test", amountRupees: 1 }))).status).toBe(200);
    const flag = await db.auditLog.findFirstOrThrow({ where: { action: "joining.amount_flagged" } });
    expect(flag.after).toMatchObject({ paymentRef: "pay_J3", paid: 1, expected: total(card.studying, card.gatewayPercent) });
    expect(JSON.stringify(flag.after)).not.toContain("join-3@example.test"); // no personal data in the log
    const r = await call(body({ paymentRef: "pay_J4", email: "join-4@example.test", status: "PASSED_OUT", amountRupees: total(card.passedOverOne, card.gatewayPercent) }));
    expect(r.status).toBe(200);
    const m = await db.member.findUniqueOrThrow({ where: { emailKey: "join-4@example.test" }, include: { renewals: true } });
    expect(m.renewals[0]!.tier).toBe("OVER_1Y");
    expect(await db.auditLog.count({ where: { action: "joining.amount_flagged" } })).toBe(1);
  });

  it("JOIN-05 a failed email send does not undo the joining; off the live site only addresses on the test list are emailed", async () => {
    const failing = async (): Promise<SendResult> => { throw new Error("smtp down"); };
    expect((await call(body({ paymentRef: "pay_J5", email: "join-5@example.test" }), { mailFn: failing })).status).toBe(200);
    expect(await db.member.count({ where: { emailKey: "join-5@example.test" } })).toBe(1);
    const dev: RuntimeFlags = { environment: "development", production: false, zoomTestAllowlist: ["join-7@example.test"] };
    await call(body({ paymentRef: "pay_J6", email: "join-6@example.test" }), { flags: dev });
    await call(body({ paymentRef: "pay_J7", email: "join-7@example.test" }), { flags: dev });
    expect(sent.map((m) => m.to.email)).toEqual(["join-7@example.test"]);
    expect(await db.member.count({ where: { emailKey: { in: ["join-6@example.test", "join-7@example.test"] } } })).toBe(2);
  });
});

describe("the passing-out year from OSF (DC-213, OSF_JOINING_PASSOUT issue)", () => {
  const over = () => total(card.passedOverOne, card.gatewayPercent);
  it("JOIN-06 the year and tier OSF priced are stored: the member keeps the year, the payment keeps the tier; a different amount for that tier is flagged; a year outside the range or a bad tier is refused", async () => {
    expect((await call(body({ paymentRef: "pay_Y1", email: "join-8@example.test", status: "PASSED_OUT", passOutYear: 2024, tier: "OVER_1Y", amountRupees: over() }))).status).toBe(200);
    const m = await db.member.findUniqueOrThrow({ where: { emailKey: "join-8@example.test" }, include: { renewals: true } });
    expect(m.passOutYear).toBe(2024);
    expect(m.renewals[0]!.tier).toBe("OVER_1Y");
    expect(await db.auditLog.count({ where: { action: "joining.amount_flagged" } })).toBe(0);
    expect((await call(body({ paymentRef: "pay_Y2", email: "join-9@example.test", status: "PASSED_OUT", passOutYear: 2025, tier: "UNDER_1Y", amountRupees: over() }))).status).toBe(200); // paid the over price for an under tier
    expect((await db.membershipRenewal.findFirstOrThrow({ where: { reference: "pay_Y2" } })).tier).toBe("UNDER_1Y");
    expect(await db.auditLog.count({ where: { action: "joining.amount_flagged" } })).toBe(1);
    for (const bad of [{ passOutYear: 1999 }, { passOutYear: 2040 }, { passOutYear: "20X4" }, { tier: "GOLD" }]) expect((await call(body({ paymentRef: "pay_Y3", email: "join-10@example.test", ...bad }))).status).toBe(400);
    expect(await db.member.count({ where: { emailKey: "join-10@example.test" } })).toBe(0);
    expect((await call(body({ paymentRef: "pay_Y4", email: "join-11@example.test", passOutYear: "2029" }))).status).toBe(200); // a 4 digit string is fine; no tier sent: guessed from the amount as before
    expect((await db.member.findUniqueOrThrow({ where: { emailKey: "join-11@example.test" } })).passOutYear).toBe(2029);
  });

  it("JOIN-08 a passed-out member has no earliest year: OSF's status is stored as the year of study and locked, the start year may be any year up to the passing year, and a student who is still studying keeps the five-year window", async () => {
    await seedDegreesAndDepartments(db as unknown as Parameters<typeof seedDegreesAndDepartments>[0]);
    const be = await db.degree.findUniqueOrThrow({ where: { nameKey: "b.e." } });
    const cse = await db.department.findUniqueOrThrow({ where: { nameKey: "computer science and engineering" } });
    expect((await call(body({ paymentRef: "pay_Z1", email: "join-14@example.test", status: "PASSED_OUT", passOutYear: 2012, tier: "OVER_1Y", amountRupees: over() }))).status).toBe(200);
    expect((await call(body({ paymentRef: "pay_Z2", email: "join-15@example.test", status: "PASSED_OUT", passOutYear: 2040, tier: "OVER_1Y", amountRupees: over() }))).status).toBe(400);
    const m = await db.member.findUniqueOrThrow({ where: { emailKey: "join-14@example.test" } });
    expect(m.yearOfStudy).toBe("Passed out");
    const form = { fullName: "Join Tester", mobile: "9000012345", yearOfStudy: "1st year", college: "Sample College", whatsappOptIn: false, consent: true, courseStartYear: 2008, passOutYear: 2012, degreeId: be.id, departmentId: cse.id };
    expect((await registerMember(m.id, { ...form, courseStartYear: 2013 })).ok).toBe(false); // start after passing
    expect((await registerMember(m.id, { ...form, courseStartYear: 208 })).ok).toBe(false); // not a 4-digit year
    const same = await registerMember(m.id, { ...form, courseStartYear: 2012 }); // start year equal to the passing-out year (DC-242)
    expect(same).toMatchObject({ ok: false, errors: { courseStartYear: "Start year must be before the passing-out year" } });
    expect((await registerMember(m.id, form)).ok).toBe(true);
    expect(await db.member.findUniqueOrThrow({ where: { id: m.id } })).toMatchObject({ courseStartYear: 2008, passOutYear: 2012, yearOfStudy: "Passed out" }); // the form's year of study is ignored
    const y = Number(todayInIndia().slice(0, 4));
    const stud = await db.member.create({ data: { name: "Join Student", email: "join-16@example.test", emailKey: "join-16@example.test" } });
    const r = await registerMember(stud.id, { ...form, courseStartYear: y - 9, passOutYear: y - 5 });
    expect(r).toMatchObject({ ok: false, errors: { courseStartYear: `Enter a year between ${y - 5} and ${y + 5}` } });
  });

  it("JOIN-09 a member created before the year of study was stored still gets the one OSF reported, read from the payment record, and it cannot be changed on the form", async () => {
    await seedDegreesAndDepartments(db as unknown as Parameters<typeof seedDegreesAndDepartments>[0]);
    const be = await db.degree.findUniqueOrThrow({ where: { nameKey: "b.e." } });
    const cse = await db.department.findUniqueOrThrow({ where: { nameKey: "computer science and engineering" } });
    await call(body({ paymentRef: "pay_Z3", email: "join-17@example.test", status: "PASSED_OUT", passOutYear: 2024, tier: "OVER_1Y", amountRupees: over() }));
    const m = await db.member.findUniqueOrThrow({ where: { emailKey: "join-17@example.test" } });
    await db.member.update({ where: { id: m.id }, data: { yearOfStudy: null } }); // as a member made before DC-218
    expect(await joinedYearOfStudy(m.id)).toBe("Passed out");
    const form = { fullName: "Join Tester", mobile: "9000012345", yearOfStudy: "1st year", college: "Sample College", whatsappOptIn: false, consent: true, courseStartYear: 2020, passOutYear: 2024, degreeId: be.id, departmentId: cse.id };
    expect((await registerMember(m.id, form)).ok).toBe(true);
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).yearOfStudy).toBe("Passed out");
  });

  it("JOIN-10 a welcome email that is skipped or fails leaves a log line with the reason and the payment reference, never the address or name", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const dev: RuntimeFlags = { environment: "development", production: false, zoomTestAllowlist: [] };
      await call(body({ paymentRef: "pay_L1", email: "join-18@example.test" }), { flags: dev });
      await call(body({ paymentRef: "pay_L2", email: "join-19@example.test" }), { mailFn: async () => ({ ok: false, reason: "not_configured" }) });
      await call(body({ paymentRef: "pay_L3", email: "join-20@example.test" }), { mailFn: async () => { throw new Error("boom join-20@example.test"); } });
      const lines = warn.mock.calls.map((c) => c.join(" "));
      expect(lines).toEqual([
        "joining: welcome email skipped, this environment may not email this address (payment pay_L1)",
        "joining: welcome email not sent, reason not_configured (payment pay_L2)",
        "joining: welcome email failed with Error (payment pay_L3)",
      ]);
      expect(lines.join(" ")).not.toContain("example.test");
    } finally { warn.mockRestore(); }
  });

  it("JOIN-07 at first sign-in the year OSF sent is kept whatever the form says; a member with no year set (a college student) still chooses it; only a Super Admin changes it, with a reason, and it is logged", async () => {
    await seedDegreesAndDepartments(db as unknown as Parameters<typeof seedDegreesAndDepartments>[0]);
    const be = await db.degree.findUniqueOrThrow({ where: { nameKey: "b.e." } });
    const cse = await db.department.findUniqueOrThrow({ where: { nameKey: "computer science and engineering" } });
    await call(body({ paymentRef: "pay_Y5", email: "join-12@example.test", status: "PASSED_OUT", passOutYear: 2024, tier: "OVER_1Y", amountRupees: over() }));
    const m = await db.member.findUniqueOrThrow({ where: { emailKey: "join-12@example.test" } });
    const y = new Date().getFullYear();
    const form = { fullName: "Join Tester", mobile: "9000012345", yearOfStudy: "Passed out", college: "Sample College", whatsappOptIn: false, consent: true, courseStartYear: y - 4, passOutYear: y - 1, degreeId: be.id, departmentId: cse.id };
    expect((await registerMember(m.id, form)).ok).toBe(true);
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).passOutYear).toBe(2024); // the year typed on the form (2025 era) is ignored
    const college = await db.member.create({ data: { name: "Join College", email: "join-13@example.test", emailKey: "join-13@example.test" } });
    expect((await registerMember(college.id, { ...form, mobile: "9000012346", yearOfStudy: "1st year", courseStartYear: y, passOutYear: y + 4 })).ok).toBe(true);
    expect((await db.member.findUniqueOrThrow({ where: { id: college.id } })).passOutYear).toBe(y + 4);
    const asSu = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
    const su = asSu((await makeAdmin("SUPER_ADMIN")).admin);
    const plain = asSu((await makeAdmin("ADMIN")).admin);
    await expect(changePassOutYear(plain, m.id, 2023, "Wrong year entered on OSF")).rejects.toMatchObject({ status: 403 });
    await expect(changePassOutYear(su, m.id, 2023, "")).rejects.toMatchObject({ status: expect.any(Number) });
    await expect(changePassOutYear(su, m.id, 1990, "Wrong year entered on OSF")).rejects.toMatchObject({ status: 422 });
    await changePassOutYear(su, m.id, 2023, "Wrong year entered on OSF");
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).passOutYear).toBe(2023);
    expect(await db.auditLog.count({ where: { action: "member.pass_out_year_change", reason: "Wrong year entered on OSF" } })).toBe(1);
  });
});
