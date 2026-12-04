import "@/styles/one.css";
import { headers } from "next/headers";
import { isCertificateId } from "@/lib/certificate";
import { todayInIndia } from "@/lib/chapter";
import { dayLabel } from "@/lib/student-sessions";
import { verifyCertificate } from "@/server/certificates";
import { clientIp } from "@/server/http";
import Link from "next/link";
import { OneFooter } from "../../(sign-in)/ui";

export const metadata = { title: { absolute: "Verify a certificate · DOS Club One" }, robots: { index: false } };

const shortDay = (d: string) => dayLabel(d, true).split(" ").slice(1).join(" "); // "4 Dec 2026": the board has no weekday

// Public (canvas 59): the answer to "is this certificate real?". No sign-in, no minutes, no download, no LinkedIn.
export default async function VerifyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await headers();
  const v = isCertificateId(id.toUpperCase()) ? await verifyCertificate(id, clientIp(new Request("http://x", { headers: h }))) : { state: "not_found" as const };
  return (
    <div className="one-shell">
      <header className="vf-header">
        <div className="vf-brand"><div className="vf-dos vf-dos-lg">DOS</div><div className="vf-word">DOS Club <span>One</span></div></div>
        <div className="vf-nav"><span>EPISODES</span><span>HOW IT WORKS</span><span>HELP</span></div>
        <Link href="/sign-in" className="vf-signin">Sign in</Link>
      </header>
      <main className="one-app-main m-main vf-main">
        <div className={v.state === "valid" || v.state === "revoked" ? "one-card vf-card" : "one-card one-card-narrow"} style={{ margin: "0 auto" }}>
          {v.state === "limited" && <><span className="one-badge one-badge-warn">Please wait</span><h3>Too many lookups</h3><p>Please try again in a minute.</p></>}
          {v.state === "not_found" && <><span className="one-badge one-badge-danger">Not found</span><h3>We could not find this certificate</h3><p>Check the certificate ID printed under the QR code and try again.</p></>}
          {(v.state === "valid" || v.state === "revoked") && (
            <>
              <div className="vf-top">
                <div className="vf-brand"><div className="vf-dos">DOS</div><div className="vf-word">DOS Club <span>One</span></div></div>
                <span className={`vf-pill one-badge ${v.state === "valid" ? "one-badge-ok" : "one-badge-danger"}`}>{v.state === "valid" ? "✓ Valid" : "Revoked"}</span>
              </div>
              <div className="vf-id">CERTIFICATE ID {v.certificateId}</div>
              <div className="vf-name">{v.recipientName}</div>
              <div className="vf-sub">{v.kind === "RECOGNITION" ? "Speaker Recognition Certificate" : "Open Source Friday Participation Certificate"}</div>
              <div className="vf-rule" />
              <div className="vf-grid">
                <div><div className="vf-eyebrow one-eyebrow">Episode</div><div className="vf-val">EP {v.episodeNumber}</div></div>
                <div><div className="vf-eyebrow one-eyebrow">Session date</div><div className="vf-val">{shortDay(v.sessionDate)}</div></div>
                <div><div className="vf-eyebrow one-eyebrow">Session</div><div className="vf-val">{v.sessionTitle ?? "—"}</div></div>
                <div><div className="vf-eyebrow one-eyebrow">Issued</div><div className="vf-val">{shortDay(todayInIndia(v.issuedAt))}</div></div>
              </div>
              {v.speaker && (
                <div className="vf-speaker"><div className="vf-spk-eyebrow">SPEAKER</div><div className="vf-val vf-spk-name">{v.speaker}</div>{v.speakerRole && <div className="vf-sub">{v.speakerRole}</div>}</div>
              )}
            </>
          )}
        </div>
      </main>
      <OneFooter />
    </div>
  );
}
