import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { resetData } from "../helpers";
import { handleJoiningHook, joiningSign } from "@/server/joining-webhook";
import { getRateCard } from "@/server/renewal";
import { gatewayCharge } from "@/lib/renewal";
import { termEnd } from "@/lib/chapter";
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
