import { ipLimit } from "@/server/mobile/limits";
import { receiptFileFor, receiptPdf } from "@/server/mobile/billing";

/** The receipt behind a signed five-minute link made by POST /api/mobile/billing/{id}/receipt-link. Anything wrong with the link is a plain 404. */
export async function GET(req: Request) {
  const slow = await ipLimit(req, "file-receipt", 120, 60000);
  if (slow) return slow;
  const r = await receiptFileFor(new URL(req.url).searchParams);
  if (!r) return new Response("Not found", { status: 404 });
  const { bytes, fileName } = await receiptPdf(r);
  return new Response(new Uint8Array(bytes), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${fileName}"`, "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
}
