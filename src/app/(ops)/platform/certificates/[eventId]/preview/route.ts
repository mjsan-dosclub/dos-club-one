import { withAuth, HttpError } from "@/server/http";
import { previewFace } from "@/server/certificates";
import { renderCertificatePng } from "@/server/certificate/render";

// A sample of the certificate for the Issue screen: the first ready student's name and a fake ID. Nothing is issued or stored.
export const GET = withAuth<{ eventId: string }>(["SUPER_ADMIN"], async ({ admin }, { eventId }) => {
  if (!/^[1-9]\d{0,9}$/.test(eventId)) throw new HttpError(404, "Event not found");
  const png = await renderCertificatePng(await previewFace(admin, Number(eventId)));
  return new Response(new Uint8Array(png), { headers: { "content-type": "image/png", "cache-control": "private, no-store", "content-disposition": "inline; filename=\"certificate-preview.png\"" } });
});
