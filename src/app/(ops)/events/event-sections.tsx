"use client";
import { useState } from "react";

// Speakers and website details, and the After-the-episode content (OSF EpisodeSpeakersFields and EpisodeLoungeFields).
export type SpeakerChoice = { id: number; name: string; honorific: string | null; designation: string | null; company: string | null };
export type DomainChoice = { key: string; label: string };

const label = (s: SpeakerChoice) => [s.honorific, s.name].filter(Boolean).join(" ");

function setValue(id: string, value: string) {
  const el = document.getElementById(id) as HTMLInputElement | null;
  if (el) el.value = value;
}

export function SpeakersSection({ speakers, domains, defaultIds, defaultDomain, defaultBlurb, defaultAgenda, errors }: {
  speakers: SpeakerChoice[]; domains: DomainChoice[]; defaultIds: number[]; defaultDomain: string; defaultBlurb: string; defaultAgenda: string[]; errors: Record<string, string>;
}) {
  const [ids, setIds] = useState<number[]>(defaultIds);
  const [pick, setPick] = useState("");
  const [blurb, setBlurb] = useState(defaultBlurb);
  const [agenda, setAgenda] = useState<string[]>(defaultAgenda.length ? defaultAgenda : [""]);
  const byId = (id: number) => speakers.find((s) => s.id === id);

  // Keep the presenter fields in step with the chosen speakers (the server writes the same values).
  const update = (next: number[]) => {
    setIds(next);
    const chosen = next.map(byId).filter((s): s is SpeakerChoice => !!s);
    if (chosen.length) {
      setValue("presenter_name", chosen.map(label).join(" & "));
      setValue("presenter_designation", [chosen[0]!.designation, chosen[0]!.company].filter(Boolean).join(", "));
    }
  };
  const move = (i: number, d: number) => { const n = [...ids]; [n[i], n[i + d]] = [n[i + d]!, n[i]!]; update(n); };

  return (
    <section aria-labelledby="sp-h" className="ef-green">
      <h3 id="sp-h" style={{ marginTop: 0 }}>Speakers and website details</h3>
      <div className="one-help" style={{ marginBottom: 8 }}>Pick speakers from Admin → Speakers so their photo and role stay the same on every page. The first speaker leads. Choosing speakers fills the presenter fields below.</div>
      {errors.speaker_ids && <div role="alert" className="one-error">{errors.speaker_ids}</div>}
      <input type="hidden" name="speaker_ids" value={JSON.stringify(ids)} />
      <ul className="ev-list">
        {ids.map((id, i) => (
          <li key={id} className="ev-chosen">
            <span className="one-mono">{i === 0 ? "LEAD" : `CO ${i}`}</span>
            <span style={{ flex: 1 }}><b>{byId(id)?.name ?? `Speaker ${id}`}</b>{byId(id) && <span className="one-muted"> · {[byId(id)!.designation, byId(id)!.company].filter(Boolean).join(", ")}</span>}</span>
            <button type="button" className="one-btn one-btn-ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
            <button type="button" className="one-btn one-btn-ghost" disabled={i === ids.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
            <button type="button" className="one-btn one-btn-danger" onClick={() => update(ids.filter((x) => x !== id))}>Remove</button>
          </li>
        ))}
      </ul>
      <div className="seat-inline" style={{ marginBottom: 12 }}>
        <label htmlFor="add-speaker" className="one-sub">Add speaker</label>
        <select id="add-speaker" className="one-input" value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">Choose…</option>
          {speakers.filter((s) => !ids.includes(s.id)).map((s) => <option key={s.id} value={s.id}>{s.name}{s.company ? ` · ${s.company}` : ""}</option>)}
        </select>
        <button type="button" className="one-btn one-btn-ghost" disabled={!pick || ids.length >= 8} onClick={() => { update([...ids, Number(pick)]); setPick(""); }}>Add</button>
        <span className="one-help">Up to 8. New speakers are added in the Speakers module (next milestone).</span>
      </div>
      <div className="one-grid-2">
        <div className="one-field">
          <label htmlFor="domain">Domain</label>
          <select id="domain" name="domain" className="one-input" defaultValue={defaultDomain}>
            <option value="">Not set</option>
            {domains.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
            {defaultDomain && !domains.some((d) => d.key === defaultDomain) && <option value={defaultDomain}>{defaultDomain}</option>}
          </select>
          {errors.domain && <div className="one-error">{errors.domain}</div>}
        </div>
        <div className="one-field">
          <label htmlFor="short_blurb">One-line blurb for cards <span className="one-muted" style={{ fontWeight: 400 }}>({blurb.length}/200)</span></label>
          <input id="short_blurb" name="short_blurb" className="one-input" maxLength={200} value={blurb} onChange={(e) => setBlurb(e.target.value)} />
          {errors.short_blurb && <div className="one-error">{errors.short_blurb}</div>}
        </div>
      </div>
      <fieldset className="one-field" style={{ border: 0, padding: 0 }}>
        <legend className="one-label">What we&apos;ll cover <span className="one-muted" style={{ fontWeight: 400 }}>(up to 12 points)</span></legend>
        <input type="hidden" name="agenda" value={JSON.stringify(agenda)} />
        {agenda.map((item, i) => (
          <div className="ef-line" key={i}>
            <textarea className="one-input" rows={2} maxLength={200} value={item} placeholder={`Point ${i + 1}`} aria-label={`Point ${i + 1}`} onChange={(e) => setAgenda(agenda.map((a, j) => (j === i ? e.target.value : a)))} />
            {agenda.length > 1 && <button type="button" className="one-btn one-btn-danger ef-x" aria-label={`Remove point ${i + 1}`} onClick={() => setAgenda(agenda.filter((_, j) => j !== i))}>×</button>}
          </div>
        ))}
        <button type="button" className="one-btn one-btn-ghost" disabled={agenda.length >= 12} onClick={() => setAgenda([...agenda, ""])}>Add point</button>
        {errors.agenda && <div className="one-error">{errors.agenda}</div>}
      </fieldset>
    </section>
  );
}

export function LoungeSection({ defaults, errors }: { defaults: { recap: string; lounge_notes: string; recording_url: string; materials: { title: string; url: string }[] }; errors: Record<string, string> }) {
  const [recap, setRecap] = useState(defaults.recap);
  const [notes, setNotes] = useState(defaults.lounge_notes);
  const [materials, setMaterials] = useState(defaults.materials.length ? defaults.materials : [{ title: "", url: "" }]);
  return (
    <section aria-labelledby="after-h" className="ef-grey">
      <h3 id="after-h" style={{ marginTop: 0 }}>Public recap</h3>
      <div className="one-help" style={{ marginBottom: 8 }}>Shown to everyone on the episode page after it ends. Plain text; blank lines start a new paragraph.</div>
      <div className="one-field">
        <label htmlFor="recap">What happened <span className="one-muted" style={{ fontWeight: 400 }}>({recap.length}/4000)</span></label>
        <textarea id="recap" name="recap" className="one-input" rows={4} maxLength={4000} value={recap} onChange={(e) => setRecap(e.target.value)} />
        {errors.recap && <div className="one-error">{errors.recap}</div>}
      </div>
      <h3 style={{ marginTop: 16 }}>Attendee lounge</h3>
      <div className="one-help" style={{ marginBottom: 8 }}>Only students marked present for this episode can open this, after confirming their email with a one-time code. Use share links from Google Drive, YouTube (unlisted), GitHub and similar; no file uploads.</div>
      <div className="one-field">
        <label htmlFor="lounge_notes">Speaker notes and takeaways <span className="one-muted" style={{ fontWeight: 400 }}>({notes.length}/20000)</span></label>
        <textarea id="lounge_notes" name="lounge_notes" className="one-input" rows={5} maxLength={20000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        {errors.lounge_notes && <div className="one-error">{errors.lounge_notes}</div>}
      </div>
      <div className="one-field">
        <label htmlFor="recording_url">Recording link</label>
        <input id="recording_url" name="recording_url" type="url" className="one-input" defaultValue={defaults.recording_url} placeholder="https://youtu.be/…" />
        {errors.recording_url && <div className="one-error">{errors.recording_url}</div>}
      </div>
      <fieldset className="one-field" style={{ border: 0, padding: 0 }}>
        <legend className="one-label">Materials <span className="one-muted" style={{ fontWeight: 400 }}>(up to 20 links)</span></legend>
        <input type="hidden" name="materials" value={JSON.stringify(materials)} />
        {materials.map((m, i) => (
          <div className="ef-line" key={i}>
            <div className="ef-mat">
              <input className="one-input" maxLength={120} placeholder="Title, e.g. Slides" aria-label={`Material ${i + 1} title`} value={m.title} onChange={(e) => setMaterials(materials.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
              <input className="one-input" type="url" placeholder="https://drive.google.com/…" aria-label={`Material ${i + 1} link`} value={m.url} onChange={(e) => setMaterials(materials.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
            </div>
            {materials.length > 1 && <button type="button" className="one-btn one-btn-danger ef-x" aria-label={`Remove material ${i + 1}`} onClick={() => setMaterials(materials.filter((_, j) => j !== i))}>×</button>}
          </div>
        ))}
        <button type="button" className="one-btn one-btn-ghost" disabled={materials.length >= 20} onClick={() => setMaterials([...materials, { title: "", url: "" }])}>Add link</button>
        {errors.materials && <div className="one-error">{errors.materials}</div>}
      </fieldset>
    </section>
  );
}
