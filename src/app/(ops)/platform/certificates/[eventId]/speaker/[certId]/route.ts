import { certificateFileName } from "@/lib/certificate";
import { getSpeakerCertificate } from "@/server/certificates";
import { renderCertificatePdf, renderCertificatePng } from "@/server/certificate/render";
import { HttpError, withAuth } from "@/server/http";

// A speaker's recognition certificate as a file, for a Super Admin to send. ?format=pdf (default) or png.
export const GET = withAuth<{ eventId: string; certId: string }>(["SUPER_ADMIN"], async ({ req, admin }, { eventId, certId }) => {
  if (!/^[1-9]\d{0,9}$/.test(eventId)) throw new HttpError(404, "Certificate not found");
  const c = await getSpeakerCertificate(admin, Number(eventId), certId);
  const face = { kind: c.kind, certificateId: c.certificateId, recipientName: c.recipientName, certificateTitle: c.certificateTitle, sessionDate: c.sessionDate.toISOString().slice(0, 10) };
  const name = certificateFileName(c.episodeNumber, c.kind);
  const png = new URL(req.url).searchParams.get("format") === "png";
  const body = png ? await renderCertificatePng(face) : await renderCertificatePdf(face, name);
  return new Response(new Uint8Array(body), { headers: { "content-type": png ? "image/png" : "application/pdf", "cache-control": "private, no-store", "content-disposition": `attachment; filename="${name}.${png ? "png" : "pdf"}"` } });
});
