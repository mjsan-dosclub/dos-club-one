import { isCertificateId } from "@/lib/certificate";
import { lookupCertificate } from "@/server/certificates";
import { osfCheck } from "@/server/osf-check";

// Public, no sign-in (DC-127): the same fields as the One verify page (canvas 59), as JSON for the OSF site.
// Never minutes, a download or any other student's data. Guarded in osfCheck.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return osfCheck(req, id, {
    scope: "certificate",
    valid: isCertificateId,
    lookup: lookupCertificate,
    shape: (c) => ({ state: c.state, kind: c.kind, certificateId: c.certificateId, recipientName: c.recipientName, certificateTitle: c.certificateTitle, episodeNumber: c.episodeNumber, sessionTitle: c.sessionTitle, sessionDate: c.sessionDate, issuedAt: c.issuedAt.toISOString(), speaker: c.speaker }),
  });
}
