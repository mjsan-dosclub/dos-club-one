import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { resetData } from "../helpers";
import { handleRenewalHook, sign } from "@/server/renewal-webhook";
import { beginRenewal, submitMastersClaim, withdrawMastersClaim } from "@/server/renewal-claim";
import { renewalView } from "@/server/renewal-view";
import type { EmailMessage, SendResult } from "@/server/email/send";
import { memberLastDay, renewalPayUrl, renewalStatus, reportRenewal, startRenewal } from "@/server/renewal";

const NOW = new Date("2027-12-01T06:00:00Z"); // 1 Dec 2027 IST
let a: string, b: string;

const mk = (tag: string, passOutYear: number) => db.member.create({ data: { name: `Ren ${tag}`, email: `ren-${tag}@example.test`, emailKey: `ren-${tag}@example.test`, status: "ACTIVE", activatedAt: new Date("2026-12-15T06:00:00Z"), passOutYear } });

beforeEach(async () => {
  await resetData();
  await db.member.deleteMany({ where: { emailKey: { startsWith: "ren-" } } });
  a = (await mk("a", 2030)).id;
  b = (await mk("b", 2025)).id;
});

describe("renewal start, report and status (DC-193)", () => {
  it("REN-11 a renewal is made for the next term at the rate card price; the second click reuses it", async () => {
    expect(await memberLastDay(a)).toBe("2027-12-14");
    const r = await startRenewal(a, NOW);
    expect(r.total).toBe(1030);
    const row = await db.membershipRenewal.findUniqueOrThrow({ where: { id: r.id } });
    expect(row).toMatchObject({ tier: "STUDYING", status: "CONFIRMING" });
    expect(row.termStart.toISOString().slice(0, 10)).toBe("2027-12-15");
    expect(row.termEnd.toISOString().slice(0, 10)).toBe("2028-12-13");
    expect((await startRenewal(a, NOW)).id).toBe(r.id);
    expect(await db.membershipRenewal.count({ where: { memberId: a } })).toBe(1);
    expect((await startRenewal(b, NOW)).total).toBe(5150); // passed out over 1 year
  });
  it("REN-12 a master's claim has to be approved before a renewal can start; once approved the price is Rs 1000", async () => {
    const claim = await db.mastersClaim.create({ data: { memberId: b, degreeLevel: "Master's", fileName: "id.jpg", mime: "image/jpeg", sizeBytes: 1 } });
    await expect(startRenewal(b, NOW)).rejects.toMatchObject({ status: 409 });
    await db.mastersClaim.update({ where: { id: claim.id }, data: { status: "NOT_APPROVED", reason: "unreadable" } });
    await expect(startRenewal(b, NOW)).rejects.toMatchObject({ status: 409 });
    await db.mastersClaim.update({ where: { id: claim.id }, data: { status: "APPROVED" } });
    expect(await startRenewal(b, NOW)).toMatchObject({ total: 1030 });
    expect(await db.membershipRenewal.count({ where: { tier: "MASTERS" } })).toBe(1);
  });
  it("REN-13 the payment site's report marks it paid once, extends the term, and a later report does not undo it", async () => {
    const { id } = await startRenewal(a, NOW);
    expect(await renewalStatus(a, id)).toEqual({ status: "CONFIRMING", renewedUntil: null });
    await reportRenewal(id, "PAID", "pay_123", NOW);
    expect(await renewalStatus(a, id)).toEqual({ status: "PAID", renewedUntil: "2028-12-13" });
    expect(await memberLastDay(a)).toBe("2028-12-13");
    await reportRenewal(id, "NOT_PAID");
    expect((await db.membershipRenewal.findUniqueOrThrow({ where: { id } })).status).toBe("PAID");
    await expect(reportRenewal("00000000-0000-4000-8000-000000000000", "PAID")).rejects.toMatchObject({ status: 404 });
  });
  it("REN-14 not paid and cancelled are kept; a new click after them makes a fresh renewal; the status page only shows the member's own", async () => {
    const first = (await startRenewal(a, NOW)).id;
    await reportRenewal(first, "CANCELLED");
    expect((await renewalStatus(a, first)).status).toBe("CANCELLED");
    const second = (await startRenewal(a, NOW)).id;
    expect(second).not.toBe(first);
    await expect(renewalStatus(b, second)).rejects.toMatchObject({ status: 404 });
  });
  it("REN-15 the payment site's report needs the right signature and a valid body; a good one marks the renewal paid", async () => {
    const { id } = await startRenewal(a, NOW);
    const secret = "test-secret";
    const body = JSON.stringify({ ref: id, result: "PAID", paymentRef: "pay_9" });
    expect((await handleRenewalHook({ rawBody: body, signature: sign(secret, body), secret: undefined })).status).toBe(503);
    expect((await handleRenewalHook({ rawBody: body, signature: null, secret })).status).toBe(401);
    expect((await handleRenewalHook({ rawBody: body, signature: sign("other", body), secret })).status).toBe(401);
    expect((await handleRenewalHook({ rawBody: body + " ", signature: sign(secret, body), secret })).status).toBe(401); // body changed after signing
    const bad = JSON.stringify({ ref: "nope", result: "PAID" });
    expect((await handleRenewalHook({ rawBody: bad, signature: sign(secret, bad), secret })).status).toBe(400);
    const unknown = JSON.stringify({ ref: "00000000-0000-4000-8000-000000000000", result: "PAID" });
    expect((await handleRenewalHook({ rawBody: unknown, signature: sign(secret, unknown), secret })).status).toBe(404);
    expect(await handleRenewalHook({ rawBody: body, signature: sign(secret, body), secret })).toEqual({ status: 200, body: { ok: true } });
    expect(await renewalStatus(a, id)).toMatchObject({ status: "PAID" });
    expect((await db.membershipRenewal.findUniqueOrThrow({ where: { id } })).reference).toBe("pay_9");
  });
  it("REN-16 the payment address is RENEWAL_PAY_URL plus the reference, https only; missing or bad means not set up", () => {
    expect(renewalPayUrl("abc", "https://osf.example.test/pay?plan=renew")).toBe("https://osf.example.test/pay?plan=renew&ref=abc");
    expect(() => renewalPayUrl("abc", undefined)).toThrow(/not set up/);
    expect(() => renewalPayUrl("abc", "not a url")).toThrow(/not set up/);
    expect(() => renewalPayUrl("abc", "http://osf.example.test/pay")).toThrow(/not set up/);
  });
  it("REN-19 a master's claim is stored with the card apart, starts under review, and a new one replaces an unapproved one; bad files are refused", async () => {
    const jpg = { name: "id.jpg", mime: "image/jpeg", bytes: new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]) };
    await expect(submitMastersClaim(a, { degreeLevel: "Master's", file: { ...jpg, mime: "image/png" } })).rejects.toMatchObject({ status: 400 });
    await expect(submitMastersClaim(a, { degreeLevel: "Master's", file: null })).rejects.toMatchObject({ status: 400 });
    await expect(submitMastersClaim(a, { degreeLevel: "PhD", file: jpg })).rejects.toBeTruthy();
    expect(await db.mastersClaim.count()).toBe(0);
    const first = await submitMastersClaim(a, { degreeLevel: "Master's", file: jpg });
    expect(first.status).toBe("UNDER_REVIEW");
    expect((await db.mastersClaimData.findUniqueOrThrow({ where: { claimId: first.id } })).bytes.length).toBe(6);
    const second = await submitMastersClaim(a, { degreeLevel: "Another degree", file: jpg });
    expect(await db.mastersClaim.findMany({ where: { memberId: a } })).toHaveLength(1);
    expect(await db.mastersClaimData.count()).toBe(1);
    await db.mastersClaim.update({ where: { id: second.id }, data: { status: "APPROVED" } });
    await withdrawMastersClaim(a); // an approved claim is kept
    expect(await db.mastersClaim.count()).toBe(1);
  });
  it("REN-20 continue to payment checks the year offered, keeps the passing year, saves the year, and returns the payment address", async () => {
    const saved = process.env.RENEWAL_PAY_URL;
    process.env.RENEWAL_PAY_URL = "https://osf.example.test/pay";
    try {
      await db.member.update({ where: { id: a }, data: { yearOfStudy: "1st year" } });
      await expect(beginRenewal(a, "1st year", NOW)).rejects.toMatchObject({ status: 400 }); // 1st year is not offered
      const r = await beginRenewal(a, "2nd year", NOW);
      expect(r.url).toBe(`https://osf.example.test/pay?ref=${r.id}`);
      const m = await db.member.findUniqueOrThrow({ where: { id: a } });
      expect(m).toMatchObject({ yearOfStudy: "2nd year", passOutYear: 2030 });
    } finally { if (saved === undefined) delete process.env.RENEWAL_PAY_URL; else process.env.RENEWAL_PAY_URL = saved; }
  });
  it("REN-21 the page data: renew with the quote, waiting after Continue, renewed after payment, grace and ended after the term, not for a college student who still has a seat", async () => {
    let v = await renewalView(a, NOW);
    expect(v).toMatchObject({ state: "renew", due: "2027-12-15", newLastDay: "2028-12-13", canPay: true, quote: { tier: "STUDYING", price: 1000, total: 1030 }, waitingId: null });
    expect(v.banner).toMatchObject({ tone: "info" } as never);
    const { id } = await startRenewal(a, NOW);
    expect((await renewalView(a, NOW)).waitingId).toBe(id);
    await reportRenewal(id, "PAID", "p1", NOW);
    v = await renewalView(a, NOW);
    expect(v).toMatchObject({ state: "renewed", renewedUntil: "2028-12-13", waitingId: null });
    expect(v.lastDay).toBe("2028-12-13");
    expect((await renewalView(b, new Date("2027-12-17T06:00:00Z"))).state).toBe("grace");
    expect((await renewalView(b, new Date("2027-12-30T06:00:00Z"))).state).toBe("ended");
    const college = await db.chapter.create({ data: { name: "Ren College", seats: 5, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
    await db.member.update({ where: { id: b }, data: { chapterId: college.id } });
    expect((await renewalView(b, NOW)).state).toBe("not_for_you");
    await db.member.update({ where: { id: b }, data: { status: "DEACTIVATED" } });
    expect((await renewalView(b, NOW)).state).toBe("seat_not_kept");
    await db.member.update({ where: { id: b }, data: { chapterId: null } });
    await db.chapter.delete({ where: { id: college.id } });
  });
});

describe("payment failed email (DC-209)", () => {
  it("REN-33 a payment the site reports as not paid emails the student once with a link to try again; a paid or cancelled one sends nothing", async () => {
    const sent: EmailMessage[] = [];
    const mail = async (m: EmailMessage): Promise<SendResult> => { sent.push(m); return { ok: true, provider: "ses", id: "ses-p" }; };
    const deps = { mail, origin: "https://one.example.test" };
    const { id } = await startRenewal(a, NOW);
    await reportRenewal(id, "NOT_PAID", undefined, NOW, deps);
    await reportRenewal(id, "NOT_PAID", undefined, NOW, deps);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to.email).toBe("ren-a@example.test");
    expect(sent[0]!.subject).toContain("payment did not go through");
    expect(sent[0]!.text).toContain("https://one.example.test/renew");
    const second = await startRenewal(a, NOW);
    await reportRenewal(second.id, "CANCELLED", undefined, NOW, deps);
    await reportRenewal(second.id, "PAID", "pay_1", NOW, deps);
    expect(sent).toHaveLength(1);
    const third = await startRenewal(b, NOW);
    await reportRenewal(third.id, "NOT_PAID", undefined, NOW, { mail: async () => { throw new Error("smtp down"); }, origin: "https://one.example.test" });
    expect((await db.membershipRenewal.findUniqueOrThrow({ where: { id: third.id } })).status).toBe("NOT_PAID");
  });
});
