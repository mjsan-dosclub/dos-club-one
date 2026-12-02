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
  const issued = certs.filter((c) => c.status === "ISSUED");
  return (
    <>
      <FlashNotice text={noticeText(notice, undefined)} dismissHref="/certificates" />
      <h1>Certificates</h1>
      <p className="one-muted">{issued.length === 0 ? "Your certificates appear here after each session you attend for 40 minutes or more." : `${issued.length} ready to download.`}</p>
      {!m?.certificateNameConfirmedAt && <div className="m-gap"><NameForm suggested={m?.name ?? ""} /></div>}
      <div className="m-grid">
        {certs.map((c) => (
          <section className="one-card" key={c.id}>
            <span className={`one-badge ${c.status === "ISSUED" ? "one-badge-ok" : "one-badge-danger"}`}>{c.status === "ISSUED" ? "Participation" : "Revoked"}</span>
            <h3>{c.certificateTitle}</h3>
            <p>{dayLabel(c.sessionDate.toISOString().slice(0, 10), true)}</p>
            <p className="one-mono m-gap">{c.certificateId}</p>
            <p className="m-gap">{printedName(c.recipientName)}</p>
            {c.status === "ISSUED" && (
              <div className="one-actions">
                <a className="one-btn" href={`/certificates/${c.certificateId}/pdf`} download={`${certificateFileName(c.episodeNumber, c.kind)}.pdf`}>Download PDF</a>
                <a className="one-btn one-btn-ghost" href={`/certificates/${c.certificateId}/png`} download={`${certificateFileName(c.episodeNumber, c.kind)}.png`}>Download PNG</a>
              </div>
            )}
            {c.status === "ISSUED" && <LinkedInDetails rows={linkedinDetails(c)} helpUrl={LINKEDIN_ADD_HELP_URL} />}
          </section>
        ))}
      </div>
    </>
  );
}
