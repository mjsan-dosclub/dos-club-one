import { receiptFileFor, receiptPdf } from "@/server/mobile/billing";

/** The receipt behind a signed five-minute link made by POST /api/mobile/billing/{id}/receipt-link. Anything wrong with the link is a plain 404. */
export async function GET(req: Request) {
  const r = await receiptFileFor(new URL(req.url).searchParams);
  if (!r) return new Response("Not found", { status: 404 });
  const { bytes, fileName } = await receiptPdf(r);
  return new Response(new Uint8Array(bytes), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${fileName}"`, "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
}
