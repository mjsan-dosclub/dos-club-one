import "@/styles/one.css";
import { headers } from "next/headers";
import { isCertificateId } from "@/lib/certificate";
import { dayLabel } from "@/lib/student-sessions";
import { verifyCertificate } from "@/server/certificates";
import { clientIp } from "@/server/http";
import { OneFooter, OneHeader } from "../../(sign-in)/ui";

export const metadata = { title: { absolute: "Verify a certificate · DOS Club One" }, robots: { index: false } };

// Public (canvas 59): the answer to "is this certificate real?". No sign-in, no minutes, no download, no LinkedIn.
export default async function VerifyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await headers();
  const v = isCertificateId(id.toUpperCase()) ? await verifyCertificate(id, clientIp(new Request("http://x", { headers: h }))) : { state: "not_found" as const };
  return (
    <div className="one-shell">
      <OneHeader />
      <main className="one-app-main m-main">
        <div className="one-card one-card-narrow" style={{ margin: "0 auto" }}>
          {v.state === "limited" && <><span className="one-badge one-badge-warn">Please wait</span><h3>Too many lookups</h3><p>Please try again in a minute.</p></>}
          {v.state === "not_found" && <><span className="one-badge one-badge-danger">Not found</span><h3>We could not find this certificate</h3><p>Check the certificate ID printed under the QR code and try again.</p></>}
          {(v.state === "valid" || v.state === "revoked") && (
            <>
              <span className={`one-badge ${v.state === "valid" ? "one-badge-ok" : "one-badge-danger"}`}>{v.state === "valid" ? "Valid" : "Revoked"}</span>
              <h3>{v.recipientName}</h3>
              <p className="one-mono">{v.certificateId}</p>
              <p>{v.kind === "RECOGNITION" ? "Speaker Recognition Certificate" : "Participation Certificate"}</p>
              <dl className="m-list m-gap">
                <li><dt>Certificate</dt><dd>{v.certificateTitle}</dd></li>
                <li><dt>Episode</dt><dd>EP {v.episodeNumber}{v.sessionTitle ? ` · ${v.sessionTitle}` : ""}</dd></li>
                <li><dt>Session date</dt><dd>{dayLabel(v.sessionDate, true)}</dd></li>
                {v.speaker && <li><dt>Speaker</dt><dd>{v.speaker}</dd></li>}
                <li><dt>Issued</dt><dd>{dayLabel(v.issuedAt.toISOString().slice(0, 10), true)}</dd></li>
              </dl>
            </>
          )}
        </div>
      </main>
      <OneFooter />
    </div>
  );
}
