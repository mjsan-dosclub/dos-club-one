import "server-only";
import { db } from "@/lib/db";
import { HttpError } from "@/server/http";
import { renewalStatus } from "@/server/renewal";
import { beginRenewal, submitMastersClaim, withdrawMastersClaim } from "@/server/renewal-claim";
import { renewalView } from "@/server/renewal-view";

/**
 * Boards M26 to M28 (Renew): the same view and the same actions as the web page (renewalView, submitMastersClaim, beginRenewal).
 * Null for a student whose college holds the seat (no renewal on their own). The payment itself happens on the website (DC-298).
 */
export async function mobileRenewal(memberId: string, now = new Date()) {
  const v = await renewalView(memberId, now);
  if (v.state === "not_for_you") return null;
  const q = v.quote;
  return {
    state: v.state,
    joinedOn: v.joinedOn,
    lastDay: v.lastDay,
    due: v.due,
    newLastDay: v.newLastDay,
    termKind: v.term?.kind ?? null,
    daysLeft: v.term && v.term.kind !== "ended" ? v.term.daysLeft : null,
    renewedUntil: v.renewedUntil,
    passOutYear: v.passOutYear,
    yearOfStudy: v.yearOfStudy,
    yearOptions: v.yearOptions,
    claim: v.claim,
    quote: q ? { tier: q.tier, price: q.price, gatewayPercent: q.price > 0 ? Number(((q.gatewayCharge / q.price) * 100).toFixed(2)) : 0 } : null,
    canPay: v.canPay,
  };
}

const MAX_UPLOAD = 3 * 1024 * 1024; // a little over the 2 MB card limit, so the clear message below is what the student sees

/** The ID card: the raw JPG as the request body, with its degree level and file name in the address. The same checks as the web (extension, type, size, first bytes). */
export async function sendIdCard(memberId: string, req: Request) {
  const q = new URL(req.url).searchParams;
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD) throw new HttpError(400, "The ID card is larger than 2 MB. Send a smaller JPG.");
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > MAX_UPLOAD) throw new HttpError(400, "The ID card is larger than 2 MB. Send a smaller JPG.");
  const file = bytes.length > 0 ? { name: q.get("fileName") ?? "", mime: req.headers.get("content-type") ?? "", bytes } : null;
  await submitMastersClaim(memberId, { degreeLevel: q.get("degreeLevel"), file });
}

export const withdrawIdCard = (memberId: string) => withdrawMastersClaim(memberId);

/** Continue to payment: makes the waiting renewal and gives the payment page address for the phone's browser. */
export const startPayment = (memberId: string, yearOfStudy: unknown) => {
  if (typeof yearOfStudy !== "string") throw new HttpError(400, "Select one of the years offered.");
  return beginRenewal(memberId, yearOfStudy);
};

/** What the phone asks after the payment page: the member's own renewal only, with its term for the Renewed card. */
export async function paymentStatus(memberId: string, id: string) {
  const s = await renewalStatus(memberId, id);
  const row = await db.membershipRenewal.findFirst({ where: { id, memberId }, select: { termStart: true } });
  return { ...s, termStart: row ? row.termStart.toISOString().slice(0, 10) : null };
}
