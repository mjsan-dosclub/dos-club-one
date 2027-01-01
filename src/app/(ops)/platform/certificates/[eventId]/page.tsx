import Link from "next/link";
import { notFound } from "next/navigation";
import { issueRoster, type IssueRow } from "@/server/certificates";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { DataTable, PersonCell } from "@/components/admin/data-table";
import { Pager } from "@/components/admin/pager";
import { pageOf } from "@/lib/pagination";
import { certTabs } from "@/lib/certificate-tabs";
import { emailLinkAction, issueAction, issueSpeakersAction, renameAction, renameSpeakerAction, revokeAction } from "../actions";
import { IssueForm, ReasonForm } from "../forms";

export const metadata = { title: { absolute: "Issue certificates · DOS Club One" } };

// Board 28: every student with their time, result and what the certificate will be.
const RESULT: Record<string, [string, string]> = { present: ["Present", "one-badge-ok"], partial: ["Partial", "one-badge-warn"], absent: ["Absent", "one-badge-danger"], not_synced: ["Not synced", "one-badge-muted"] };
const CERT: Record<IssueRow["state"], [string, string] | null> = {
  issued: ["Issued", "one-badge-ok"], revoked: ["Revoked", "one-badge-danger"], ready: ["Will issue", "one-badge-ok"],
  no_member: ["Not signed in to One", "one-badge-warn"], no_name: ["Name not confirmed", "one-badge-warn"], under_40: null,
};

export default async function IssuePage({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { eventId } = await params;
  if (!/^[1-9]\d{0,9}$/.test(eventId)) notFound();
  const id = Number(eventId);
  let r;
  try { r = await issueRoster(me, id); } catch (e) { if (e instanceof HttpError && e.status === 404) notFound(); throw e; }
  const query = await searchParams;
  const group = certTabs(r.rows, query.tab);
  const list = pageOf(group.rows, query); // the Issue button still counts and issues every ready student, on any tab or page
  const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
  return (
    <div className="pe-page ic-page">
      <h1>Issue certificates</h1>
      <div className="one-sub">{`EP ${r.event.episode_number ?? "–"} · ${r.event.title ?? ""} · ${r.event.report_received ? "Zoom report received" : "Zoom report not received yet"}`}</div>
      <div className="ic-gap" />
      {r.blocker && <div role="alert" className="one-error" style={{ marginBottom: 12 }}>{r.blocker}</div>}
      <nav className="hk-tabs" aria-label="Certificate groups">
        {group.tabs.map((t) => (
          <Link key={t.key} href={`/platform/certificates/${id}?tab=${t.key}&page_size=${list.page_size}`} className={t.key === group.current ? "hk-tab-on" : undefined} aria-current={t.key === group.current ? "page" : undefined}>{t.label} ({t.count})</Link>
        ))}
      </nav>
      <div className="sd-table pe-table">
        <div className="ic-row sd-th"><div>Student</div><div>Time in call</div><div>Result</div><div>Certificate</div><div /></div>
        {r.rows.length === 0 ? <div className="sd-empty">Nobody is registered for this event yet.</div> : group.rows.length === 0 && <div className="sd-empty">Nobody in this group.</div>}
        {list.rows.map((x) => {
          const [rt, rc] = RESULT[x.result] ?? RESULT.not_synced!;
          const cert = CERT[x.state];
          return (
            <div className="ic-row" key={x.registration_id}>
              <div>{x.student_name ?? x.email}</div>
              <div title={mmss(x.seconds)}>{Math.floor(x.seconds / 60)} min</div>
              <div><span className={`one-badge ${rc}`}>{rt}</span></div>
              <div>{cert ? <span className={`one-badge ${cert[1]}`}>{cert[0]}</span> : <span className="sd-sub">None</span>}</div>
              <div>
                {x.member_id && (x.state === "issued" || x.state === "ready" || x.state === "revoked") && (
                  <details>
                    <summary>Change name or revoke</summary>
                    <ReasonForm action={renameAction.bind(null, id, x.member_id)} label="Change name" fields={[{ name: "name", label: "Name on certificates", placeholder: "Full name" }, { name: "reason", label: "Reason" }]} />
                    {x.certificate?.status === "ISSUED" && <ReasonForm danger action={revokeAction.bind(null, id, x.certificate.certificateId)} label="Revoke" fields={[{ name: "reason", label: "Reason" }]} />}
                  </details>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <Pager page={list} base={`/platform/certificates/${id}`} q={{ tab: group.current, page_size: String(list.page_size) }} />
      <div className="ic-actions">
        <IssueForm action={issueAction.bind(null, id)} ready={r.ready} disabled={!!r.blocker} />
        <Link className="one-btn one-btn-ghost" href={`/platform/certificates/${id}/preview`} target="_blank">Preview one</Link>
      </div>
      <div className="one-notice one-notice-warn ic-note">
        <div className="one-notice-icon" aria-hidden>!</div>
        <div><b>Time is counted to the second</b><span>29 min 59 sec is Partial. Overlapping joins on two devices count once and raise a review flag.</span></div>
      </div>
      <section className="ic-speakers" aria-labelledby="sp-h">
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
    </div>
  );
}
