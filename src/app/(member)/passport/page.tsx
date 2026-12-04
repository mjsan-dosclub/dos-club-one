import Link from "next/link";
import QRCode from "qrcode";
import { passportCheckUrl, passportFileName } from "@/lib/passport";
import { dayLabel } from "@/lib/student-sessions";
import { requireMember } from "@/server/member-auth";
import palette from "@/server/passport-palette.json";
import { getPassport } from "@/server/passport";
import { ChoicesForm } from "./choices-form";
import { DownloadButton } from "./download-button";

export const metadata = { title: { absolute: "Passport · DOS Club One" } };

const longDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
const STATUS = { active: ["Active", "one-badge-ok"], deactivated: ["Deactivated", "one-badge-danger"], expired: ["Expired", "one-badge-warn"] } as const;
const SKILL_PILL: Record<string, string> = { "Verified by DOS Club": "one-badge-ok", "Self-reported": "one-badge-muted", "Workshop exposure": "one-badge-info" };

// The student's Passport (board 86). Always readable; the PDF unlocks when the required sections are done.
export default async function PassportPage() {
  const me = await requireMember();
  const p = await getPassport(me.memberId);
  const [statusText, statusClass] = STATUS[p.status];
  const verified = p.skills.filter((k) => k.label === "Verified by DOS Club").length;
  const doneCount = p.checklist.filter((s) => s.done).length;
  const justStarted = p.counters.sessions === 0 && p.counters.skills === 0;
  const qr = await QRCode.toString(passportCheckUrl(p.passportId), { type: "svg", margin: 0, color: { dark: palette.ink } });
  return (
    <>
      <div className="pp-top">
        <div>
          <h1 className="m-h1-lg">Passport</h1>
          <div className="pp-sub">Your record at DOS Club. Download it as a PDF to share.</div>
        </div>
        <div className="pp-btns">
          <DownloadButton enabled={p.canDownload} fileName={passportFileName(p.passportId)} />
          <a className="one-btn one-btn-ghost" href={passportCheckUrl(p.passportId)} target="_blank" rel="noreferrer">Open public status page</a>
        </div>
      </div>
      <div className="pp-gap" />

      {p.status === "expired" && (
        <div className="one-card pp-state pp-bad" role="status" style={{ marginBottom: 18 }}>
          <div className="one-eyebrow">Downloads paused</div>
          <h3>Your chapter has expired</h3>
          <p>You can still read your passport. Downloads and the public check stop until you renew.</p>
        </div>
      )}

      <section className="one-card" aria-label="Identity">
        <div className="pp-id">
          <div className="pp-qr" role="img" aria-label="QR code for your public passport check" dangerouslySetInnerHTML={{ __html: qr }} />
          <div className="pp-who">
            <div className="pp-name">{p.header.name}</div>
            <div className="pp-line">{[p.header.college, [p.header.degree, p.header.department].filter(Boolean).join(" "), p.header.year].filter(Boolean).join(" · ")}</div>
            <div className="pp-meta">
              <span className={`one-badge ${statusClass}`}>{statusText}</span>
              <span className="pp-mono">Passport ID {p.passportId}</span>
              <span className="pp-sm">· Member since {longDate(p.header.memberSince)}</span>
            </div>
          </div>
          <div className="pp-aside"><div className="pp-note">Anyone who scans the QR code on your PDF sees only Active, Deactivated or Expired. No name, no marks.</div></div>
        </div>
      </section>

      {justStarted && (
        <div className="one-card pp-state" style={{ marginTop: 18 }}>
          <div className="one-eyebrow">Just started</div>
          <h3>Your passport is empty</h3>
          <p>It fills as you attend sessions of 40 minutes or more and add to your Skills profile.</p>
          <div className="pp-more"><Link className="one-btn one-btn-ghost" href="/sessions">See events</Link></div>
        </div>
      )}

      <div className="pp-counters">
        {([[p.counters.sessions, "Sessions attended", "each one has a certificate"], [p.counters.certificates, "Certificates", "one per session of 40+ min"], [p.counters.skills, "Skills", `${verified} verified, ${p.skills.length - verified} self`], [p.counters.hackathons, "Hackathons", "from Accomplishments"], [p.counters.internships, "Internship", "from Internships"]] as const).map(([n, label, hint]) => (
          <div className="one-card pp-tile" key={label}><div className="pp-n">{n}</div><b>{label}</b><span>{hint}</span></div>
        ))}
      </div>

      <div className="pp-cols">
        <div>
          <Table first title="Sessions" sub="Only sessions with a certificate" cols="2.6fr 1fr 1.4fr 1.2fr" empty="No sessions of 40 minutes or more yet." head={["Session", "Date", "Status", "Certificate"]}
            rows={p.sessions.map((s) => [<b key="a">{s.title}</b>, dayLabel(s.date.slice(0, 10)), <span key="b" className="one-badge one-badge-ok">{s.status}</span>, s.certificateId ?? ""])}
            note="Only sessions where you were present for 40 minutes or more appear here, because that is when the certificate is issued. It shows you took part. It is learning exposure, not proof of a skill." />
          <Table title="Skills" sub="Each one shows its source" cols="2fr 1.4fr 1.6fr" empty="No skills yet. Add them in Skills." head={["Skill", "Label", "Where it comes from"]}
            rows={p.skills.map((s) => [<b key="a">{s.name}</b>, <span key="b" className={`one-badge ${SKILL_PILL[s.label] ?? "one-badge-muted"}`}>{s.label}</span>, s.source])} />
          <Table title="Certificates" sub="One per session of 40 minutes or more" cols="2fr 1.4fr 1.6fr" empty="Your certificates appear here after each session you attend." head={["Certificate", "Session", "Speaker"]}
            rows={p.certificates.map((c) => [<b key="a">{c.certificateId}</b>, c.session, c.speaker])} />
          <Table title="Hackathons" sub="From Skills → My profile → Accomplishments" cols="2fr 1.4fr 1.6fr" empty="No hackathons added." head={["Hackathon", "Role", "Date"]}
            rows={p.hackathons.map((h) => [<b key="a">{h.title}</b>, h.role, h.date ?? ""])} />
          <Table title="Internships" sub="" cols="2fr 1.4fr 1.6fr" empty="No internships yet." head={["Internship", "Programme", "Period"]}
            rows={p.internships.map((i) => [<b key="a">{i.title}</b>, i.programme, i.period])} />
        </div>

        <div className="pp-side">
          <section className="one-card" aria-labelledby="pp-contact-h">
            <div className="one-eyebrow" id="pp-contact-h">Contact details on your PDF</div>
            <ChoicesForm linkedin={p.contact.linkedin} github={p.contact.github} email={p.contact.email} mobile={p.contact.mobile} />
          </section>
          <section className="one-card" aria-labelledby="pp-never-h">
            <div className="one-eyebrow" id="pp-never-h">Never on your passport</div>
            {["Marks and attendance minutes", "Sessions under 40 minutes or still pending", "Who you matched with or reported in Hackathons", "Your Discord from Hackathons connections"].map((t) => <div key={t} className="pp-li"><span className="pp-x" aria-hidden="true">✕</span><span>{t}</span></div>)}
            <div className="pp-more pp-note">Only you can share your passport, by downloading the PDF. Nothing is shared with employers automatically. Nothing can be hidden except the contact details below, so the sheet stays honest.</div>
          </section>
          <section className="one-card" aria-labelledby="pp-how-h">
            <div className="one-eyebrow" id="pp-how-h">How it works</div>
            {["It fills itself as you attend sessions and add to your Skills profile.", "You can download it once your profile has the required sections.", "Every skill shows where it comes from.", "The PDF shows its issue date. Downloads stop if your membership ends.", "Your college admin sees counts only, as in College reports."].map((t) => <div key={t} className="pp-li"><span className="pp-tick" aria-hidden="true">✓</span><span>{t}</span></div>)}
          </section>
        </div>
      </div>

      <div className="pp-big"><h2>Before the PDF unlocks</h2></div>
      <section className="one-card pp-check" aria-labelledby="pp-todo-h">
        <div className="pp-check-head">
          <div>
            <h3 id="pp-todo-h">{p.canDownload ? "Your passport is ready to download" : "Finish your profile to download your passport"}</h3>
            <div className="pp-sub">You can read your passport now. The PDF unlocks when every section below is done.</div>
          </div>
          <DownloadButton enabled={p.canDownload} fileName={passportFileName(p.passportId)} />
        </div>
        <div className="pp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={p.checklist.length} aria-valuenow={doneCount} aria-label="Passport sections done"><i style={{ width: `${(doneCount / p.checklist.length) * 100}%` }} /></div>
        <div className="pp-note">{doneCount} of {p.checklist.length} done</div>
        {p.checklist.map((s) => (
          <div key={s.key} className="pp-step">
            <span><span className={`pp-c${s.done ? " pp-on" : ""}`} aria-hidden="true">{s.done ? "✓" : ""}</span>{s.label}</span>
            {s.done ? <span className="one-badge one-badge-ok">Done</span> : <Link className="one-btn" href={s.href}>Add now</Link>}
          </div>
        ))}
      </section>
    </>
  );
}

function Table({ title, sub, cols, head, rows, empty, note, first }: { title: string; sub: string; cols: string; head: string[]; rows: React.ReactNode[][]; empty: string; note?: string; first?: boolean }) {
  return (
    <section aria-label={title}>
      <div className="pp-h" style={first ? { marginTop: 22 } : undefined}><h2>{title}</h2><span>{sub}</span></div>
      <div className="one-card pp-tbl" role="table" aria-label={title}>
        <div className="pp-tr pp-th" role="row" style={{ ["--cols" as string]: cols }}>{head.map((h) => <div key={h} role="columnheader">{h}</div>)}</div>
        {rows.length === 0 ? <div className="pp-empty">{empty}</div> : rows.map((r, i) => <div className="pp-tr" role="row" key={i} style={{ ["--cols" as string]: cols }}>{r.map((c, j) => <div key={j} role="cell">{c}</div>)}</div>)}
      </div>
      {note && <div className="pp-note" style={{ marginTop: 10 }}>{note}</div>}
    </section>
  );
}
