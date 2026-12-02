import "@/styles/one.css";
import Image from "next/image";
import { headers } from "next/headers";
import { certificateFileName, LINKEDIN_ADD_HELP_URL, linkedinDetails, verifyUrl } from "@/lib/certificate";
import { LinkedInDetails } from "@/components/linkedin-details";
import { certificateForLink } from "@/server/certificates";
import { clientIp } from "@/server/http";
import { OneFooter, OneHeader } from "../../(sign-in)/ui";

export const metadata = { title: { absolute: "Your speaker certificate · DOS Club One" }, robots: { index: false, follow: false } };

// Opened from the speaker's email: a private link (no sign-in). Shows the certificate, downloads, and the public verify address.
export default async function SpeakerCertificatePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = await certificateForLink(token, clientIp(new Request("http://x", { headers: await headers() })));
  return (
    <div className="one-shell">
      <OneHeader />
      <main className="one-app-main m-main">
        {r.state !== "ok" ? (
          <div className="one-card one-card-narrow" style={{ margin: "0 auto" }}>
            <span className="one-badge one-badge-warn">{r.state === "limited" ? "Please wait" : "Link not available"}</span>
            <h3>{r.state === "limited" ? "Too many requests" : "This link is not available"}</h3>
            <p>{r.state === "limited" ? "Please try again in a minute." : "The link may have been replaced by a newer one, or the certificate was withdrawn. Please contact the DOS Club team."}</p>
          </div>
        ) : (
          <>
            <h1>Your speaker certificate</h1>
            <p className="one-muted">Thank you for sharing your knowledge with the Descience Opensource Club community.</p>
            <div className="m-gap">
              <Image src={`/speaker-certificate/${token}/file?format=view`} alt={`Recognition certificate for ${r.cert.recipientName}`} width={1308} height={924} unoptimized style={{ width: "100%", maxWidth: 900, height: "auto", border: "1px solid var(--one-border)", borderRadius: 12 }} />
            </div>
            <div className="one-actions m-gap">
              <a className="one-btn" href={`/speaker-certificate/${token}/file?format=pdf`} download={`${certificateFileName(r.cert.episodeNumber, "RECOGNITION")}.pdf`}>Download PDF</a>
              <a className="one-btn one-btn-ghost" href={`/speaker-certificate/${token}/file?format=png`} download={`${certificateFileName(r.cert.episodeNumber, "RECOGNITION")}.png`}>Download PNG</a>
            </div>
            <LinkedInDetails rows={linkedinDetails(r.cert)} helpUrl={LINKEDIN_ADD_HELP_URL} />
            <p className="m-note m-gap"><strong>Anyone can verify this certificate</strong> {verifyUrl(r.cert.certificateId)}</p>
          </>
        )}
      </main>
      <OneFooter />
    </div>
  );
}
