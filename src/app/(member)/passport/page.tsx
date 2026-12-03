import Link from "next/link";
import { passportCheckUrl, passportFileName } from "@/lib/passport";
import { requireMember } from "@/server/member-auth";
import { getPassport } from "@/server/passport";
import { ChoicesForm } from "./choices-form";
import { DownloadButton } from "./download-button";

export const metadata = { title: { absolute: "Passport · DOS Club One" } };

const longDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
const STATUS = { active: ["Active", "one-badge-ok"], deactivated: ["Deactivated", "one-badge-danger"], expired: ["Expired", "one-badge-warn"] } as const;

// The student's Passport (board 86). Always readable; the PDF unlocks when the required sections are done.
export default async function PassportPage() {
  const me = await requireMember();
  const p = await getPassport(me.memberId);
  const [statusText, statusClass] = STATUS[p.status];
  const verified = p.skills.filter((k) => k.label === "Verified by DOS Club").length;
  const doneCount = p.checklist.filter((s) => s.done).length;
  const justStarted = p.counters.sessions === 0 && p.counters.skills === 0;
  return (
    <>
      <div className="pp-top">
        <div>
          <h1>Passport</h1>
          <p className="one-muted" style={{ marginTop: 4 }}>Your record at DOS Club. Download it as a PDF to share.</p>
        </div>
        <div className="one-actions" style={{ marginTop: 0 }}>
          <DownloadButton enabled={p.canDownload} fileName={passportFileName(p.passportId)} />
          <a className="one-btn one-btn-ghost" href={passportCheckUrl(p.passportId)} target="_blank" rel="noreferrer">Open public status page</a>
        </div>
      </div>

      {p.status === "expired" && <div className="one-card one-notice-warn m-gap" role="status"><b>Downloads paused. Your chapter has expired.</b><br />You can still read your passport. Downloads and the public check stop until you renew.</div>}

      <section className="one-card m-gap pp-id" aria-label="Identity">
        <div>
          <h2>{p.header.name}</h2>
          <p className="one-muted">{[p.header.college, [p.header.degree, p.header.department].filter(Boolean).join(" "), p.header.year].filter(Boolean).join(" · ")}</p>
          <p><span className={`one-badge ${statusClass}`}>{statusText}</span> <span className="one-mono">Passport ID {p.passportId}</span> <span className="one-muted">· Member since {longDate(p.header.memberSince)}</span></p>
          <p className="one-help">Anyone who scans the QR code on your PDF sees only Active, Deactivated or Expired. No name, no marks.</p>
        </div>
      </section>

      {justStarted && <div className="one-card m-gap"><div className="one-eyebrow">Just started</div><h3>Your passport is empty</h3><p>It fills as you attend sessions of 40 minutes or more and add to your Skills profile.</p><div className="one-actions"><Link className="one-btn" href="/sessions">See events</Link></div></div>}

      <div className="pp-counters m-gap">
        {([[p.counters.sessions, "Sessions attended", "each one has a certificate"], [p.counters.certificates, "Certificates", "one per session of 40+ min"], [p.counters.skills, "Skills", `${verified} verified, ${p.skills.length - verified} self`], [p.counters.hackathons, "Hackathons", "from Accomplishments"], [p.counters.internships, "Internship", "from Internships"]] as const).map(([n, label, hint]) => (
          <div className="one-card" key={label}><div className="pp-n">{n}</div><div>{label}</div><div className="one-help">{hint}</div></div>
        ))}
      </div>

      <Section title="Sessions" sub="Only sessions with a certificate" empty="No sessions of 40 minutes or more yet." head={["Session", "Date", "Status", "Certificate"]} rows={p.sessions.map((s) => [s.title, longDate(s.date), s.status, s.certificateId ?? ""])} note="Only sessions where you were present for 40 minutes or more appear here, because that is when the certificate is issued. It shows you took part. It is learning exposure, not proof of a skill." />
      <Section title="Skills" sub="Each one shows its source" empty="No skills yet. Add them in Skills." head={["Skill", "Label", "Where it comes from"]} rows={p.skills.map((s) => [s.name, s.label, s.source])} />
      <Section title="Certificates" sub="One per session of 40 minutes or more" empty="Your certificates appear here after each session you attend." head={["Certificate", "Session", "Speaker"]} rows={p.certificates.map((c) => [c.certificateId, c.session, c.speaker])} />
      <Section title="Hackathons" sub="From Skills → My profile → Accomplishments" empty="No hackathons added." head={["Hackathon", "Role", "Date"]} rows={p.hackathons.map((h) => [h.title, h.role, h.date ?? ""])} />
      <Section title="Internships" sub="" empty="No internships yet." head={["Internship", "Programme", "Period"]} rows={p.internships.map((i) => [i.title, i.programme, i.period])} />

      <section className="one-card m-gap" aria-labelledby="pp-contact-h">
        <h3 id="pp-contact-h">Contact details on your PDF</h3>
        <ChoicesForm linkedin={p.contact.linkedin} github={p.contact.github} email={p.contact.email} mobile={p.contact.mobile} />
      </section>

      <section className="one-card m-gap" aria-labelledby="pp-never-h">
        <h3 id="pp-never-h">Never on your passport</h3>
        {["Marks and attendance minutes", "Sessions under 40 minutes or still pending", "Who you matched with or reported in Hackathons", "Your Discord from Hackathons connections"].map((t) => <div key={t} className="pp-li"><span aria-hidden="true">✕</span><span>{t}</span></div>)}
        <p className="one-help">Only you can share your passport, by downloading the PDF. Nothing is shared with employers automatically. Nothing can be hidden except the contact details above, so the sheet stays honest.</p>
      </section>

      <section className="one-card m-gap" aria-labelledby="pp-todo-h">
        <div className="one-eyebrow">Before the PDF unlocks</div>
        <h3 id="pp-todo-h">{p.canDownload ? "Your passport is ready to download" : "Finish your profile to download your passport"}</h3>
        <p className="one-muted">You can read your passport now. The PDF unlocks when every section below is done. <b>{doneCount} of {p.checklist.length} done</b></p>
        {p.checklist.map((s) => (
          <div key={s.key} className="pp-li">
            <span aria-hidden="true" style={{ color: s.done ? "var(--dos-primary-dark)" : "var(--text-muted)" }}>{s.done ? "✓" : "○"}</span>
            <span>{s.label}</span>
            {s.done ? <span className="one-badge one-badge-ok">Done</span> : <Link className="one-btn one-btn-ghost" href={s.href}>Add now</Link>}
          </div>
        ))}
      </section>

      <section className="one-card m-gap" aria-labelledby="pp-how-h">
        <h3 id="pp-how-h">How it works</h3>
        {["It fills itself as you attend sessions and add to your Skills profile.", "You can download it once your profile has the required sections.", "Every skill shows where it comes from.", "The PDF shows its issue date. Downloads stop if your membership ends.", "Your college admin sees counts only, as in College reports."].map((t) => <div key={t} className="pp-li"><span aria-hidden="true">✓</span><span>{t}</span></div>)}
      </section>
    </>
  );
}

function Section({ title, sub, head, rows, empty, note }: { title: string; sub: string; head: string[]; rows: string[][]; empty: string; note?: string }) {
  return (
    <section className="one-card m-gap" aria-label={title}>
      <h3>{title}</h3>
      {sub && <p className="one-help">{sub}</p>}
      {rows.length === 0 ? <p className="one-muted">{empty}</p> : (
        <div className="pp-table" role="table" aria-label={title} style={{ ["--cols" as string]: head.length }}>
          <div className="pp-tr pp-th" role="row">{head.map((h) => <span key={h} role="columnheader">{h}</span>)}</div>
          {rows.map((r, i) => <div className="pp-tr" role="row" key={i}>{r.map((c, j) => <span key={j} role="cell">{c}</span>)}</div>)}
        </div>
      )}
      {note && <p className="one-help">{note}</p>}
    </section>
  );
}
