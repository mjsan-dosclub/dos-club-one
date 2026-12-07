import "@/styles/one.css";
import { headers } from "next/headers";
import { checkPassport } from "@/server/passport";
import { clientIp } from "@/server/http";
import { passportCheckUrl } from "@/lib/passport";
import { OneFooter, OneHeader } from "../../../(sign-in)/ui";
import { TryAnother } from "./try-another";

export const metadata = { title: { absolute: "Passport check · DOS Club One" }, robots: { index: false } };

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const COPY = {
  active: { badge: "one-badge-ok", mark: "✓", label: "Active", head: "This passport is valid", text: "The student is a current member of DOS Club." },
  deactivated: { badge: "one-badge-danger", mark: "✕", label: "Deactivated", head: "This passport is no longer valid", text: "The membership behind it has ended." },
  expired: { badge: "one-badge-warn", mark: "!", label: "Expired", head: "This passport has expired", text: "The chapter term has ended." },
} as const;

// Public (board 88), no sign-in. Only the status, the ID and the issue date; no name or personal data. The status is read live each time.
export default async function PassportCheckPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await headers();
  const v = await checkPassport(decodeURIComponent(id), clientIp(new Request("http://x", { headers: h })));
  return (
    <div className="one-shell">
      <OneHeader />
      <main className="one-app-main m-main">
        <div className="pc-title">
          <h1>Passport check</h1>
          <p className="one-muted">Shows whether a DOS Club passport is still valid.</p>
          <p><span className="pc-chip">{passportCheckUrl(decodeURIComponent(id).slice(0, 40))}</span></p>
        </div>
        <div className="one-card one-card-narrow" style={{ margin: "24px auto" }}>
          {v.state === "limited" && <><span className="one-badge one-badge-warn">Please wait</span><h3>Too many lookups</h3><p>Please try again in a minute.</p></>}
          {v.state === "not_found" && (
            <>
              <div className="one-eyebrow">Not found</div>
              <h3 className="pc-head pc-head-nf">We could not find this passport</h3>
              <p>Check the ID or scan the QR code again. If you think this is a mistake, write to info@descienceosclub.com.</p>
              <TryAnother />
            </>
          )}
          {v.state === "found" && (
            <>
              <div className="pp-stat"><span className={`pp-dot one-badge ${COPY[v.status].badge}`} aria-hidden="true">{COPY[v.status].mark}</span><span className={`one-badge ${COPY[v.status].badge}`}>{COPY[v.status].label}</span></div>
              <h3 className="pc-head">{COPY[v.status].head}</h3>
              <p>{COPY[v.status].text}</p>
              <div className="pc-facts">
                <div><div className="one-eyebrow">Passport ID</div><div className="one-mono pc-id">{v.passportId}</div></div>
                <div><div className="one-eyebrow">Issued</div><div className="pc-issued">{longDate(v.issuedAt)}</div></div>
              </div>
              <p className="one-help pc-note">This page shows no name and no personal data.</p>
            </>
          )}
        </div>
      </main>
      <OneFooter />
    </div>
  );
}
