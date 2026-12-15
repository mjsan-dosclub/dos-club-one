import { ipLimit } from "@/server/mobile/limits";
import { HttpError } from "@/server/http";
import { passportFileFor, passportPdf } from "@/server/mobile/passport";

/** The Passport PDF behind a signed five-minute link made by POST /api/mobile/passport/file-link. Anything wrong with the link is a plain 404. */
export async function GET(req: Request) {
  const slow = await ipLimit(req, "file-passport", 120, 60000);
  if (slow) return slow;
  const r = await passportFileFor(new URL(req.url).searchParams);
  if (!r) return new Response("Not found", { status: 404 });
  try {
    const { bytes, fileName } = await passportPdf(r);
    return new Response(new Uint8Array(bytes), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${fileName}"`, "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
  } catch (e) {
    if (e instanceof HttpError) return new Response(e.publicMessage, { status: e.status });
    throw e;
  }
}
