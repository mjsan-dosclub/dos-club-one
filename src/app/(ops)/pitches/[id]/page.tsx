import Link from "next/link";
import { notFound } from "next/navigation";
import { dayText, PageHead } from "../../events/ui";
import { formatClock, formatDay } from "@/lib/format-time";
import { THANK_YOU_LABEL } from "@/lib/validation/pitch";
import { requirePageAdmin } from "@/server/page-auth";
import { getPitch } from "@/server/pitches";
import { DeleteForever, RestoreButton, SendThankYou, StatusForm, TrashButton } from "../pitch-controls";

export const metadata = { title: { absolute: "Enquiry · DOS Club One" } };

const formatIST = (d: Date) => `${formatDay(d)} ${d.getUTCFullYear()}, ${formatClock(d)} IST`;
const safeLink = (v: string | null) => { try { const u = new URL(v ?? ""); return u.protocol === "https:" || u.protocol === "http:" ? u.href : null; } catch { return null; } };

export default async function PitchPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  const a = /^[1-9]\d{0,9}$/.test(id) ? await getPitch(me, Number(id)) : null;
  if (!a) notFound();
  const link = safeLink(a.link);
  const trashed = a.deleted_at !== null;
  const canQueue = !trashed && ["not_requested", "failed", "skipped"].includes(a.thank_you_status);
  const details: [string, React.ReactNode][] = [
    ["Full name", a.name], ["Email", <a key="e" className="dt-name" href={`mailto:${a.email}`}>{a.email}</a>],
    ["Mobile number", a.mobile_number ? <a key="m" className="dt-name" href={`tel:${a.mobile_number}`}>{a.mobile_number}</a> : "Not provided"],
    ["Role", a.speaker_role ?? "Not separately recorded"], ["Company / organisation", a.company ?? "Not separately recorded"],
    ...(!a.speaker_role && !a.company ? [["Role & company (original submission)", a.role_company] as [string, string]] : []),
    ["LinkedIn / submitted profile", link ? <a key="l" className="dt-name" href={link} target="_blank" rel="noopener noreferrer">{a.link} ↗</a> : "Not provided"],
    ["Domain", a.domain_label ?? "Not provided"], ["Best time to call (IST)", a.preferred_call_time ?? "Not provided"],
    ["Preferred Fridays", a.preferred_fridays.length ? a.preferred_fridays.map((d) => dayText(d)).join(" · ") : "Flexible"],
    ["Received", formatIST(new Date(a.created_at))], ["Last updated", formatIST(new Date(a.updated_at))], ...(a.deleted_at ? [["Moved to trash", formatIST(new Date(a.deleted_at))] as [string, string]] : []),
  ];
  return (
    <>
      <nav aria-label="Breadcrumb" className="one-sub"><Link className="dt-name" href={trashed ? "/pitches/trash" : "/pitches"}>{trashed ? "Enquiry trash" : "Speaker pitches"}</Link> / Enquiry #{a.id}</nav>
      <PageHead title={a.title} sub={`${a.name}${trashed ? " · In trash" : ""}`}>
        {trashed ? <RestoreButton id={a.id} /> : <TrashButton id={a.id} />}
      </PageHead>
      {!trashed && <div className="one-card" style={{ maxWidth: 900, marginBottom: 16 }}><StatusForm id={a.id} status={a.status} /></div>}
      <section className="one-card" style={{ maxWidth: 900, marginBottom: 16 }} aria-labelledby="det-h">
        <h2 id="det-h" style={{ marginTop: 0 }}>Speaker &amp; contact details</h2>
        <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: "16px 32px", margin: 0 }}>
          {details.map(([k, v]) => <div key={k}><dt className="one-muted" style={{ fontSize: 12 }}>{k}</dt><dd style={{ margin: "4px 0 0", overflowWrap: "anywhere" }}>{v}</dd></div>)}
        </dl>
      </section>
      <section className="one-card" style={{ maxWidth: 900, marginBottom: 16 }} aria-labelledby="ty-h">
        <h2 id="ty-h" style={{ marginTop: 0 }}>Speaker thank-you email</h2>
        <p>Status: <b>{THANK_YOU_LABEL[a.thank_you_status]}</b>{a.thank_you_sent_at && <> · sent {formatIST(new Date(a.thank_you_sent_at))}</>}{a.thank_you_attempted_at && !a.thank_you_sent_at && <> · last tried {formatIST(new Date(a.thank_you_attempted_at))}</>}</p>
        {a.thank_you_error && <p className="one-error" role="status">{a.thank_you_error}</p>}
        {canQueue ? <div className="one-actions" style={{ marginTop: 0 }}><SendThankYou id={a.id} label={a.thank_you_status === "not_requested" ? "Send thank-you email" : "Retry thank-you email"} /></div>
          : <p className="one-help">{trashed ? "Restore this enquiry to send the email." : a.thank_you_status === "sent" ? "Already sent." : "Queued or in progress. Refresh to see the result."}</p>}
      </section>
      <section className="one-card" style={{ maxWidth: 900 }} aria-labelledby="abs-h">
        <h2 id="abs-h" style={{ marginTop: 0 }}>What participants will walk away with</h2>
        <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{a.abstract}</p>
      </section>
      {trashed && <DeleteForever id={a.id} title={a.title} />}
    </>
  );
}
