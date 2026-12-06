import "server-only";
import { db } from "@/lib/db";
import { termEnd, todayInIndia } from "@/lib/chapter";
import { formatDay } from "@/lib/format-time";
import { gatewayCharge, type Tier } from "@/lib/renewal";
import type { JoiningInput } from "@/lib/validation/joining";
import { audit } from "./audit";
import { sendEmail, type EmailMessage, type SendResult } from "./email/send";
import { emailAssets, paidWelcome } from "./email/templates";
import { HttpError } from "./http";
import { normaliseEmail } from "./identity/resolve";
import { receiptNo } from "./receipt-pdf";
import { getRateCard } from "./renewal";
import { runtimeFlags, zoomMayRegister, type RuntimeFlags } from "./runtime-flags";
import { INVITE_DAYS, issueInvite } from "./seats";

export type JoiningDeps = { mail?: (m: EmailMessage) => Promise<SendResult>; origin?: string; now?: Date; flags?: RuntimeFlags };

const total = (price: number, percent: number) => Math.round((price + gatewayCharge(price, percent)) * 100) / 100;

/**
 * An individual paid on the OSF site (DC-210, DC-211): creates the member (no chapter), the paid 52 week membership, the personal invitation (14 days) and sends the Paid welcome email.
 * Safe to repeat: the same payment id changes nothing and sends nothing. An email that already belongs to a member is refused (409). A different amount is accepted and flagged in the audit log, because the money is already taken.
 */
/** The year of study OSF reported with the joining payment, read from the payment's audit row. Covers members created before it was stored on the member (DC-227). */
export async function joinedYearOfStudy(memberId: string): Promise<string | null> {
  const row = await db.auditLog.findFirst({ where: { action: "joining.paid", entity: "member", entityId: memberId }, select: { after: true } });
  const status = (row?.after as { status?: string } | null)?.status;
  return status && status in YEAR_LABEL ? YEAR_LABEL[status as keyof typeof YEAR_LABEL] : null;
}

const YEAR_LABEL = { YEAR_1: "1st year", YEAR_2: "2nd year", YEAR_3: "3rd year", YEAR_4: "4th year", PASSED_OUT: "Passed out" } as const;

export async function registerJoining(d: JoiningInput, deps: JoiningDeps = {}): Promise<void> {
  const now = deps.now ?? new Date();
  const emailKey = normaliseEmail(d.email);
  if (await db.membershipRenewal.findFirst({ where: { reference: d.paymentRef, status: "PAID" }, select: { id: true } })) return;
  if (await db.member.findUnique({ where: { emailKey }, select: { id: true } })) throw new HttpError(409, "This email already has an account.");

  // The year OSF priced must be a year One accepts (the same window as the quote, on the India date).
  const thisYear = Number(todayInIndia(now).slice(0, 4));
  if (d.passOutYear !== undefined && (d.status === "PASSED_OUT" ? d.passOutYear < 1000 || d.passOutYear > thisYear : d.passOutYear < thisYear - 5 || d.passOutYear > thisYear + 5)) throw new HttpError(400, "Invalid report.");

  const card = await getRateCard();
  const studying = total(card.studying, card.gatewayPercent), over = total(card.passedOverOne, card.gatewayPercent), under = total(card.passedUnderOne, card.gatewayPercent);
  // The tier OSF reports is the one One's quote gave when the order was made (DC-213). Without it (an older OSF) the tier is guessed from the amount as before.
  const tierTotal = { STUDYING: studying, UNDER_1Y: under, OVER_1Y: over };
  const guessed: Tier = d.status !== "PASSED_OUT" ? "STUDYING" : d.amountRupees === under && d.amountRupees !== over ? "UNDER_1Y" : "OVER_1Y";
  const tier: Tier = d.tier ?? guessed;
  const expected = d.tier ? [tierTotal[d.tier]] : d.status === "PASSED_OUT" ? [over, under] : [studying];
  const matches = expected.includes(d.amountRupees);
  const price = matches ? (tier === "STUDYING" ? card.studying : tier === "UNDER_1Y" ? card.passedUnderOne : card.passedOverOne) : d.amountRupees; // a flagged payment shows what was actually paid
  const charge = matches ? Math.round((d.amountRupees - price) * 100) / 100 : 0;

  let created: { memberId: string; renewalId: string; token: string };
  try {
    created = await db.$transaction(async (tx) => {
      const m = await tx.member.create({ data: { name: d.name, email: d.email, emailKey, status: "INVITED", yearOfStudy: YEAR_LABEL[d.status], ...(d.passOutYear !== undefined ? { passOutYear: d.passOutYear } : {}) } });
      const r = await tx.membershipRenewal.create({ data: { memberId: m.id, termStart: new Date(`${d.paidOn}T00:00:00Z`), termEnd: new Date(`${termEnd(d.paidOn)}T00:00:00Z`), tier, price, gatewayCharge: charge, total: d.amountRupees, status: "PAID", reference: d.paymentRef, paidAt: now } });
      const inv = await issueInvite(tx, m.id, now);
      await audit(tx, { actorId: null, action: "joining.paid", entity: "member", entityId: m.id, after: { paymentRef: d.paymentRef, status: d.status, tier, passOutYear: d.passOutYear ?? null } });
      if (!matches) await audit(tx, { actorId: null, action: "joining.amount_flagged", entity: "member", entityId: m.id, after: { paymentRef: d.paymentRef, status: d.status, paid: d.amountRupees, expected: expected[0] } });
      return { memberId: m.id, renewalId: r.id, token: inv.token };
    });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") { // the same payment arrived twice at once, or the email was taken in between
      if (await db.membershipRenewal.findFirst({ where: { reference: d.paymentRef, status: "PAID" }, select: { id: true } })) return;
      throw new HttpError(409, "This email already has an account.");
    }
    throw e;
  }

  // After it is saved. A failed send never undoes the joining; a Super Admin can send the invitation again. Off the live site only addresses on the test list get email (OQ-38, DC-051).
  try {
    if (!zoomMayRegister(deps.flags ?? runtimeFlags(), { email: d.email, isTest: false })) {
      console.warn(`joining: welcome email skipped, this environment may not email this address (payment ${d.paymentRef})`); // no address or name in the log
      return;
    }
    const origin = (deps.origin ?? process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
    emailAssets.logoUrl = origin.startsWith("https://") ? `${origin}/brand/dos-club-logo.png` : undefined;
    const mail = paidWelcome({ firstName: d.name.split(" ")[0] ?? d.name, inviteUrl: `${origin}/invite/${created.token}`, receiptNo: receiptNo(created.renewalId), paidOn: `${formatDay(new Date(`${d.paidOn}T00:00:00Z`))} ${d.paidOn.slice(0, 4)}`, amountRupees: d.amountRupees, expiresInDays: INVITE_DAYS });
    const res = await (deps.mail ?? sendEmail)({ to: { email: d.email, name: d.name }, subject: mail.subject, text: mail.text, html: mail.html, idempotencyKey: `paid-welcome-${d.paymentRef}` });
    if (res.ok) await db.emailMessage.create({ data: { provider: res.provider, providerMessageId: res.id, kind: "paid_welcome", memberId: created.memberId } });
    else console.warn(`joining: welcome email not sent, reason ${res.reason} (payment ${d.paymentRef})`);
  } catch (e) {
    // the member and the invitation exist; log the kind of error only, an SMTP message can carry the address
    console.warn(`joining: welcome email failed with ${e instanceof Error ? e.name : "an error"} (payment ${d.paymentRef})`);
  }
}
