import { ipLimit } from "@/server/mobile/limits";
import { certificateFileName } from "@/lib/certificate";
import { renderCertificatePdf, renderCertificatePng } from "@/server/certificate/render";
import { certificateFileFor } from "@/server/mobile/certificates";

/** The file behind a signed five-minute link made by POST /api/mobile/certificates/{id}/link. Anything wrong with the link is a plain 404. */
export async function GET(req: Request) {
  const slow = await ipLimit(req, "file-cert", 120, 60000);
  if (slow) return slow;
  const c = await certificateFileFor(new URL(req.url).searchParams);
  if (!c) return new Response("Not found", { status: 404 });
  const kind = c.fileKind;
  const face = { certificateId: c.certificateId, recipientName: c.recipientName, certificateTitle: c.certificateTitle, sessionDate: c.sessionDate.toISOString().slice(0, 10) };
  const name = certificateFileName(c.episodeNumber, c.kind);
  const headers = { "cache-control": "private, no-store", "content-disposition": `attachment; filename="${name}.${kind}"` };
  if (kind === "png") return new Response(new Uint8Array(await renderCertificatePng(face)), { headers: { ...headers, "content-type": "image/png" } });
  return new Response(new Uint8Array(await renderCertificatePdf(face, name)), { headers: { ...headers, "content-type": "application/pdf" } });
}
