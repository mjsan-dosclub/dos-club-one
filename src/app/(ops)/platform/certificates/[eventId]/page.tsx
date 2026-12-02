import Link from "next/link";
import { notFound } from "next/navigation";
import { issueRoster, type IssueRow } from "@/server/certificates";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { DataTable, PersonCell } from "@/components/admin/data-table";
import { PageHead } from "../../../events/ui";
import { emailLinkAction, issueAction, issueSpeakersAction, renameAction, renameSpeakerAction, revokeAction } from "../actions";
import { IssueForm, ReasonForm } from "../forms";

export const metadata = { title: { absolute: "Issue certificates · DOS Club One" } };

const STATE: Record<IssueRow["state"], string> = {
  issued: "Issued", revoked: "Revoked", ready: "Ready to issue", no_member: "Has not signed in to One", no_name: "Has not confirmed a name", under_40: "Under 40 minutes",
};

export default async function IssuePage({ params }: { params: Promise<{ eventId: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { eventId } = await params;
  if (!/^[1-9]\d{0,9}$/.test(eventId)) notFound();
  const id = Number(eventId);
  let r;
  try { r = await issueRoster(me, id); } catch (e) { if (e instanceof HttpError && e.status === 404) notFound(); throw e; }
  const shown = r.rows.filter((x) => x.eligible || x.certificate);
  return (
    <>
      <PageHead title={`Issue certificates · EP ${r.event.episode_number ?? "–"}`} sub={`${r.event.title ?? ""} · certificate title: ${r.event.certificate_title ?? "not set"}`}>
        <Link className="one-btn one-btn-ghost" href={`/platform/certificates/${id}/preview`} target="_blank">Preview one</Link>
        <IssueForm action={issueAction.bind(null, id)} ready={r.ready} disabled={!!r.blocker} />
      </PageHead>
      {r.blocker && <div role="alert" className="one-error">{r.blocker}</div>}
      <p className="one-muted">Students with 40 minutes or more in the call. Time is counted to the second.</p>
      <div className="m-gap">
        <DataTable
          caption="Attendees" base={`/platform/certificates/${id}`} q={{}} rows={shown} getKey={(x) => x.registration_id} empty="Nobody has 40 minutes or more yet."
          columns={[
            { header: "Student", width: "2fr", render: (x) => <PersonCell name={x.student_name} sub={x.email} /> },
            { header: "Time in call", render: (x) => `${Math.floor(x.seconds / 60)}:${String(Math.floor(x.seconds % 60)).padStart(2, "0")}` },
            { header: "Result", render: (x) => x.result },
            { header: "Certificate", width: "1.4fr", render: (x) => STATE[x.state] },
            {
              header: "Actions", width: "2.2fr",
              render: (x) => x.member_id && (x.state === "issued" || x.state === "ready" || x.state === "revoked") ? (
                <details>
                  <summary>Change name or revoke</summary>
                  <ReasonForm action={renameAction.bind(null, id, x.member_id)} label="Change name" fields={[{ name: "name", label: "Name on certificates", placeholder: "Full name" }, { name: "reason", label: "Reason" }]} />
                  {x.certificate?.status === "ISSUED" && <ReasonForm danger action={revokeAction.bind(null, id, x.certificate.certificateId)} label="Revoke" fields={[{ name: "reason", label: "Reason" }]} />}
                </details>
              ) : null,
            },
          ]}
        />
      </div>
      <section className="m-gap" aria-labelledby="sp-h">
        <h2 id="sp-h">Speaker recognition certificates</h2>
        <p className="one-muted">One for each speaker linked to this event. Speakers have no One account: email each speaker a private link, from which they download the PDF or PNG.</p>
        <div className="m-gap"><IssueForm action={issueSpeakersAction.bind(null, id)} ready={r.speakersReady} disabled={!!r.blocker} noun="recognition certificate" /></div>
        <div className="m-gap">
          <DataTable
            caption="Speakers" base={`/platform/certificates/${id}`} q={{}} rows={r.speakers} getKey={(x) => x.speaker_id} empty="No speaker is linked to this event. Add one on the event form." serial={false}
            columns={[
              { header: "Speaker", width: "2fr", render: (x) => <PersonCell name={x.name} /> },
              { header: "Certificate", render: (x) => (x.state === "issued" ? "Issued" : x.state === "revoked" ? "Revoked" : "Ready to issue") },
              {
                header: "Actions", width: "2.2fr",
                render: (x) => x.certificate ? (
                  <details>
                    <summary>{x.certificate.certificateId}</summary>
                    {x.certificate.status === "ISSUED" && (
                      <>
                        <p className="one-muted">{x.certificate.linkSentAt ? `Link emailed to ${x.certificate.linkSentTo} on ${x.certificate.linkSentAt.toISOString().slice(0, 10)}.` : "The link has not been emailed yet."}</p>
                        <ReasonForm action={emailLinkAction.bind(null, id, x.certificate.certificateId)} label={x.certificate.linkSentAt ? "Email a new link" : "Email link"} fields={[{ name: "email", label: "Speaker's email", defaultValue: x.certificate.linkSentTo ?? "" }]} />
                        <p className="one-actions">
                          <a className="one-btn one-btn-ghost" href={`/platform/certificates/${id}/speaker/${x.certificate.certificateId}?format=pdf`}>Download PDF</a>
                          <a className="one-btn one-btn-ghost" href={`/platform/certificates/${id}/speaker/${x.certificate.certificateId}?format=png`}>Download PNG</a>
                        </p>
                      </>
                    )}
                    {x.certificate.status === "ISSUED" && <ReasonForm action={renameSpeakerAction.bind(null, id, x.certificate.certificateId)} label="Change name" fields={[{ name: "name", label: "Name on certificate", defaultValue: x.name }, { name: "reason", label: "Reason" }]} />}
                    {x.certificate.status === "ISSUED" && <ReasonForm danger action={revokeAction.bind(null, id, x.certificate.certificateId)} label="Revoke" fields={[{ name: "reason", label: "Reason" }]} />}
                  </details>
                ) : null,
              },
            ]}
          />
        </div>
      </section>
    </>
  );
}
