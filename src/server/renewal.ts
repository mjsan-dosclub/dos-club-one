import "server-only";
import { db } from "@/lib/db";
import { addDays, termEnd, todayInIndia } from "@/lib/chapter";
import { canContinueToPayment, renewalQuote, type MastersStatus, type RateCard } from "@/lib/renewal";
import { HttpError } from "./http";
import { sendEmail, type EmailMessage, type SendResult } from "./email/send";
import { emailAssets, paymentFailed } from "./email/templates";

// A student renews on the Open Source Friday payment page in a new tab; this page waits and learns the result (DC-193, owner answer to OQ-174).
// The renewal row is the reference: One makes it before the student leaves, the payment site reports the result for that reference.

export async function getRateCard(): Promise<RateCard> {
  const r = await db.billingSettings.findUniqueOrThrow({ where: { id: 1 } });
  return { studying: r.studyingPrice, passedUnderOne: r.passedUnderOnePrice, passedOverOne: r.passedOverOnePrice, gatewayPercent: r.gatewayEnabled ? Number(r.gatewayPercent) : 0 }; // switch off = no charge line (board 101)
}

/** The last active day of the member's current term: 52 weeks from joining, or the end of the latest paid renewal. */
export async function memberLastDay(memberId: string): Promise<string | null> {
  const m = await db.member.findUnique({ where: { id: memberId }, select: { activatedAt: true } });
  if (!m?.activatedAt) return null;
  const own = termEnd(todayInIndia(m.activatedAt));
  const paid = await db.membershipRenewal.findFirst({ where: { memberId, status: "PAID" }, orderBy: { termEnd: "desc" }, select: { termEnd: true } });
  const paidEnd = paid ? paid.termEnd.toISOString().slice(0, 10) : null;
  return paidEnd && paidEnd > own ? paidEnd : own;
}

const latestClaim = (memberId: string) => db.mastersClaim.findFirst({ where: { memberId }, orderBy: { submittedAt: "desc" } });

/** Makes (or reuses) the waiting renewal for the next term and returns its reference. The price comes from the rate card at this moment (DC-163). */
export async function startRenewal(memberId: string, now = new Date()): Promise<{ id: string; total: number }> {
  const m = await db.member.findUnique({ where: { id: memberId }, select: { passOutYear: true } });
  const last = await memberLastDay(memberId);
  if (!m || m.passOutYear == null || !last) throw new HttpError(409, "Your profile needs a passing-out year before you can renew.");
  const claim = await latestClaim(memberId);
  const masters: MastersStatus = claim ? claim.status : "NONE";
  if (!canContinueToPayment({ masters, claimed: !!claim })) throw new HttpError(409, "Your ID card has to be approved before you can pay.");
  const today = todayInIndia(now);
  const quote = renewalQuote({ passOutYear: m.passOutYear, today, masters, card: await getRateCard() });
  const start = addDays(last, 1);
  const mine = { memberId, termStart: new Date(start), status: "CONFIRMING" as const };
  const waiting = await db.membershipRenewal.findFirst({ where: mine });
  const data = { tier: quote.tier, price: quote.price, gatewayCharge: quote.gatewayCharge, total: quote.total, termEnd: new Date(termEnd(start)) };
  const row = waiting ? await db.membershipRenewal.update({ where: { id: waiting.id }, data }) : await db.membershipRenewal.create({ data: { ...mine, ...data } });
  return { id: row.id, total: Number(row.total) };
}

/** The payment site reports the result for a reference. Safe to repeat: a paid renewal stays paid. */
export async function reportRenewal(id: string, result: "PAID" | "NOT_PAID" | "CANCELLED", paymentRef?: string, now = new Date(), deps: { mail?: (m: EmailMessage) => Promise<SendResult>; origin?: string } = {}) {
  const row = await db.membershipRenewal.findUnique({ where: { id } });
  if (!row) throw new HttpError(404, "Unknown renewal.");
  if (row.status === "PAID") return row;
  const updated = await db.membershipRenewal.update({ where: { id }, data: { status: result, reference: paymentRef ?? row.reference, paidAt: result === "PAID" ? now : null } });
  // A student who was not kept at their college renewal (DC-203) and now pays for their own membership leaves the chapter and is active again.
  if (result === "PAID") await db.member.updateMany({ where: { id: row.memberId, expiresOn: { not: null } }, data: { expiresOn: null, chapterId: null } });
  if (result === "NOT_PAID" && row.status !== "NOT_PAID") await emailPaymentFailed(row.memberId, deps); // once per failure (DC-209)
  return updated;
}

/** Tells the student the payment did not go through, with a link to try again. A failed send never changes the renewal. */
async function emailPaymentFailed(memberId: string, deps: { mail?: (m: EmailMessage) => Promise<SendResult>; origin?: string }) {
  try {
    const m = await db.member.findUnique({ where: { id: memberId }, select: { name: true, email: true } });
    if (!m) return;
    const origin = (deps.origin ?? process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
    emailAssets.logoUrl = origin.startsWith("https://") ? `${origin}/brand/dos-club-logo.png` : undefined;
    const mail = paymentFailed({ firstName: m.name.split(" ")[0] ?? m.name, retryUrl: `${origin}/renew` });
    await (deps.mail ?? sendEmail)({ to: { email: m.email, name: m.name }, subject: mail.subject, text: mail.text, html: mail.html });
  } catch {
    // the student still sees the result on the renew page
  }
}

/** What the waiting page polls: only the member's own renewal. */
export async function renewalStatus(memberId: string, id: string) {
  const row = await db.membershipRenewal.findFirst({ where: { id, memberId }, select: { status: true, termEnd: true } });
  if (!row) throw new HttpError(404, "Unknown renewal.");
  return { status: row.status, renewedUntil: row.status === "PAID" ? row.termEnd.toISOString().slice(0, 10) : null };
}

/** The Open Source Friday payment page for a renewal: RENEWAL_PAY_URL with the reference added (DC-194). The page opens in a new tab. */
export function renewalPayUrl(id: string, base = process.env.RENEWAL_PAY_URL): string {
  if (!base) throw new HttpError(503, "Renewal payment is not set up yet.");
  let u: URL;
  try { u = new URL(base); } catch { throw new HttpError(503, "Renewal payment is not set up yet."); }
  if (u.protocol !== "https:" && u.hostname !== "localhost") throw new HttpError(503, "Renewal payment is not set up yet.");
  u.searchParams.set("ref", id);
  return u.toString();
}
