import { db } from "@/lib/db";
import { requireMember } from "@/server/member-auth";
import { listMemberCertificates } from "@/server/certificates";
import { noticeText } from "@/lib/notices";
import { FlashNotice } from "@/components/admin/chrome";
import { certificateFileName, LINKEDIN_ADD_HELP_URL, linkedinDetails, printedName } from "@/lib/certificate";
import { LinkedInDetails } from "@/components/linkedin-details";
import { dayLabel } from "@/lib/student-sessions";
import { NameForm } from "./name-form";

export const metadata = { title: { absolute: "Certificates · DOS Club One" } };

export default async function CertificatesPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const me = await requireMember();
  const { notice } = await searchParams;
  const m = await db.member.findUnique({ where: { id: me.memberId }, select: { name: true, certificateNameConfirmedAt: true } });
  const certs = await listMemberCertificates(me.memberId);
  return (
    <>
      <FlashNotice text={noticeText(notice, undefined)} dismissHref="/certificates" />
      <h1 className="m-h1-lg">Certificates</h1>
      <p className="one-muted" style={{ marginTop: 4 }}>Every session you attended for 40 minutes or more.</p>
      {!m?.certificateNameConfirmedAt && <div className="m-gap"><NameForm suggested={m?.name ?? ""} /></div>}
      {certs.length === 0 && <p className="one-card m-gap">Your certificates appear here after each session you attend for 40 minutes or more.</p>}
      <div className="m-certs">
        {certs.map((c) => (
          <section className="one-card m-cert" key={c.id}>
            {c.status === "ISSUED" ? (
              <img className="m-cert-prev" src={`/certificates/${c.certificateId}/png`} alt={`Preview of ${c.certificateTitle}`} loading="lazy" />
            ) : (
              <div className="m-cert-prev m-cert-off">Revoked</div>
            )}
            <h3>{c.certificateTitle}</h3>
            <p>Session {dayLabel(c.sessionDate.toISOString().slice(0, 10), true).replace(/^\w+ /, "")} · Issued {c.issuedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}</p>
            <p className="one-mono one-muted" style={{ fontSize: 11.5 }}>{c.certificateId} · {printedName(c.recipientName)}</p>
            {c.status === "ISSUED" ? (
              <>
                <div className="one-actions m-cert-acts">
                  <a className="one-btn one-btn-ghost" href={`/certificates/${c.certificateId}/pdf`} download={`${certificateFileName(c.episodeNumber, c.kind)}.pdf`}>PDF</a>
                  <a className="one-btn one-btn-ghost" href={`/certificates/${c.certificateId}/png`} download={`${certificateFileName(c.episodeNumber, c.kind)}.png`}>PNG</a>
                  <div className="m-li"><LinkedInDetails rows={linkedinDetails(c)} helpUrl={LINKEDIN_ADD_HELP_URL} /></div>
                </div>
              </>
            ) : <p className="m-gap"><span className="one-badge one-badge-danger">Revoked</span></p>}
          </section>
        ))}
      </div>
    </>
  );
}
