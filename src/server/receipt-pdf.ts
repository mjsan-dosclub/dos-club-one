import "server-only";
import { PDFDocument, StandardFonts, rgb as pdfColor } from "pdf-lib";
import { db } from "@/lib/db";
import palette from "./passport-palette.json";
import { HttpError } from "./http";
import { isOwnMember } from "./billing-view";

// The receipt of a paid renewal (board 99, DC-163): a PDF with the legal name, address and GSTIN from Billing settings, the price and the gateway charge.
// While GST is off it is a receipt. TODO(QUESTION) OQ-184: the tax invoice for when GST is on, and the receipt number format, are not defined.
const A4 = { w: 595.28, h: 841.89 };
const M = 50;
const hex = (h: string) => { const n = parseInt(h.slice(1), 16); return pdfColor(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
const C = { ink: hex(palette.ink), muted: hex(palette.muted), line: hex(palette.line), green: hex(palette.green) };
const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const rs = (n: number) => `Rs ${n.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
export const receiptNo = (renewalId: string) => `R-${renewalId.slice(0, 8).toUpperCase()}`;

export async function buildReceiptPdf(memberId: string, renewalId: string): Promise<{ bytes: Uint8Array; fileName: string }> {
  if (!(await isOwnMember(memberId))) throw new HttpError(403, "Billing is for members who joined on their own");
  const r = await db.membershipRenewal.findFirst({ where: { id: renewalId, memberId }, include: { member: { select: { name: true, email: true } } } });
  if (!r || r.status !== "PAID") throw new HttpError(404, "There is no receipt for this payment");
  const s = await db.billingSettings.findUniqueOrThrow({ where: { id: 1 } });
  const doc = await PDFDocument.create();
  const page = doc.addPage([A4.w, A4.h]);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  let y = A4.h - M;
  const text = (t: string, o: { x?: number; size?: number; f?: typeof font; color?: typeof C.ink; right?: boolean } = {}) => {
    const size = o.size ?? 11, f = o.f ?? font;
    const x = o.right ? A4.w - M - f.widthOfTextAtSize(t, size) : (o.x ?? M);
    page.drawText(t, { x, y, size, font: f, color: o.color ?? C.ink });
  };
  const rule = () => page.drawLine({ start: { x: M, y }, end: { x: A4.w - M, y }, thickness: 0.6, color: C.line });
  text("DOS Club", { size: 20, f: bold, color: C.green }); text("Receipt", { size: 20, f: bold, right: true }); y -= 22;
  text(s.legalName ?? "", { f: bold }); y -= 14;
  for (const ln of (s.address ?? "").split(/\r?\n/)) { text(ln, { color: C.muted, size: 10 }); y -= 13; }
  if (s.receiptGstin) { text(`GSTIN ${s.receiptGstin}`, { color: C.muted, size: 10 }); y -= 13; }
  if (s.contactEmail) { text(s.contactEmail, { color: C.muted, size: 10 }); y -= 13; }
  y -= 12; rule(); y -= 22;
  const kv = (k: string, v: string) => { text(k, { color: C.muted }); text(v, { x: 200 }); y -= 18; };
  kv("Receipt no.", receiptNo(r.id)); kv("Date", day(r.paidAt ?? r.createdAt)); kv("Received from", r.member.name); kv("Email", r.member.email);
  kv("For", "DOS Club individual membership, 52 weeks"); kv("Term", `${day(r.termStart)} to ${day(r.termEnd)}`);
  if (r.reference) kv("Payment reference", r.reference);
  y -= 6; rule(); y -= 22;
  const amt = (k: string, v: number, strong = false) => { text(k, { f: strong ? bold : font }); text(rs(v), { right: true, f: strong ? bold : font }); y -= 20; };
  amt("Membership price", Number(r.price)); amt("Payment gateway charge", Number(r.gatewayCharge)); rule(); y -= 20; amt("Total paid", Number(r.total), true);
  y -= 8; text(s.gstEnabled ? "GST was not charged on this payment." : "GST is not charged.", { color: C.muted, size: 10 });
  return { bytes: await doc.save(), fileName: `dos-club-receipt-${receiptNo(r.id)}.pdf` };
}
