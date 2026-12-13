import "server-only";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { blindId } from "@/server/auth/crypto";
import { billingView, isOwnMember } from "@/server/billing-view";
import { HttpError } from "@/server/http";
import { buildReceiptPdf } from "@/server/receipt-pdf";

const origin = () => (process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
export const RECEIPT_LINK_MS = 5 * 60 * 1000;

/** Board M29 (Billing): the same view as the web page. Null for a member whose college holds the seat (no Billing). Renew now opens the website (DC-295). */
export async function mobileBilling(memberId: string, now = new Date()) {
  const v = await billingView(memberId, now);
  if (!v) return null;
  return {
    status: v.status,
    start: v.start,
    lastDay: v.lastDay,
    due: v.due,
    state: v.state,
    renewedUntil: v.renewedUntil,
    price: v.price,
    priceOn: v.priceOn,
    gatewayPercent: v.gatewayPercent,
    idCardApprovedOn: v.idCard?.approvedOn ?? null,
    open: v.open,
    opensOn: v.opensOn,
    renewUrl: `${origin()}/renew`,
    history: v.history.map((h) => ({ id: h.id, on: h.on, price: h.price, status: h.status, kind: h.kind, receipt: h.status === "PAID" })),
  };
}

const sign = (id: string, exp: number) => blindId("receipt-file", id, String(exp));

/** A link that opens one paid receipt for 5 minutes. It carries no member id; the signature is the permission. */
export async function receiptFileLink(memberId: string, renewalId: string, now = Date.now()) {
  if (!(await isOwnMember(memberId))) throw new HttpError(403, "Billing is for members who joined on their own");
  const r = await db.membershipRenewal.findFirst({ where: { id: renewalId, memberId, status: "PAID" }, select: { id: true } });
  if (!r) throw new HttpError(404, "There is no receipt for this payment");
  const exp = now + RECEIPT_LINK_MS;
  return { url: `${origin()}/api/mobile/receipt-file?${new URLSearchParams({ id: r.id, exp: String(exp), sig: sign(r.id, exp) })}` };
}

/** The paid payment a good, unexpired link names; null for anything else. */
export async function receiptFileFor(q: URLSearchParams, now = Date.now()) {
  const id = q.get("id") ?? "", exp = Number(q.get("exp")), sig = q.get("sig") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id) || !Number.isFinite(exp) || exp < now) return null;
  const want = Buffer.from(sign(id, exp)), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return db.membershipRenewal.findFirst({ where: { id, status: "PAID" }, select: { id: true, memberId: true } });
}

export const receiptPdf = (r: { id: string; memberId: string }) => buildReceiptPdf(r.memberId, r.id);
