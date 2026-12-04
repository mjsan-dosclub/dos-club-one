"use client";
import { useState } from "react";

const Opt = () => <span className="cf-opt"> optional</span>;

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

  const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <>
      {errors.speaker_ids && <div role="alert" className="one-error">{errors.speaker_ids}</div>}
      <input type="hidden" name="speaker_ids" value={JSON.stringify(ids)} />
      {ids.length > 0 && (
        <div className="cf-chosen">
          {ids.map((id, i) => {
            const sp = byId(id);
            return (
              <div key={id} className="cf-speaker">
                <div className="cf-avatar" aria-hidden="true">{initials(sp?.name ?? "S")}</div>
                <div className="cf-speaker-text">
                  <div className="cf-speaker-name">{sp?.name ?? `Speaker ${id}`}{i === 0 && <> <span className="one-badge one-badge-ok">Leads</span></>}</div>
                  <div className="cf-speaker-sub">{[sp?.designation, sp?.company].filter(Boolean).join(" · ")}</div>
                </div>
                <button type="button" className="one-btn one-btn-ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                <button type="button" className="one-btn one-btn-ghost" disabled={i === ids.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                <button type="button" className="one-btn one-btn-link" onClick={() => update(ids.filter((x) => x !== id))}>Remove</button>
              </div>
            );
          })}
        </div>
      )}
      <div className="cf-add">
        <div className="cf-add-field">
          <label htmlFor="add-speaker">Add speaker<Opt /></label>
          <select id="add-speaker" className="cf-input" value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Choose from library</option>
            {speakers.filter((s) => !ids.includes(s.id)).map((s) => <option key={s.id} value={s.id}>{s.name}{s.company ? ` · ${s.company}` : ""}</option>)}
          </select>
          <div className="cf-help">Up to 8 speakers. Speakers already added are hidden from the list.</div>
        </div>
        <button type="button" className="one-btn one-btn-ghost cf-add-btn" disabled={!pick || ids.length >= 8} onClick={() => { update([...ids, Number(pick)]); setPick(""); }}>Add</button>
        <a className="one-btn one-btn-ghost cf-add-btn" href="/speakers/new" target="_blank" rel="noreferrer">New speaker ↗</a>
      </div>
      <div className="cf-grid2">
        <div className="cf-field">
          <label htmlFor="domain">Domain<Opt /></label>
          <select id="domain" name="domain" className="cf-input" defaultValue={defaultDomain}>
            <option value="">Not set</option>
            {domains.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
            {defaultDomain && !domains.some((d) => d.key === defaultDomain) && <option value={defaultDomain}>{defaultDomain}</option>}
          </select>
          {errors.domain && <div className="one-error">{errors.domain}</div>}
        </div>
        <div className="cf-field">
          <label htmlFor="short_blurb">One-line blurb for cards<Opt /></label>
          <input id="short_blurb" name="short_blurb" className="cf-input" maxLength={200} placeholder="Up to 200 characters" value={blurb} onChange={(e) => setBlurb(e.target.value)} />
          <div className={errors.short_blurb ? "one-error" : "cf-help"}>{errors.short_blurb ?? `${blurb.length} of 200`}</div>
        </div>
      </div>
      <fieldset className="cf-points">
        <legend>What we will cover <span>(up to 12 points)</span></legend>
        <input type="hidden" name="agenda" value={JSON.stringify(agenda)} />
        {agenda.map((item, i) => (
          <div className="cf-point" key={i}>
            <input className="cf-point-input" maxLength={200} value={item} placeholder={`Point ${i + 1}`} aria-label={`Point ${i + 1}`} onChange={(e) => setAgenda(agenda.map((a, j) => (j === i ? e.target.value : a)))} />
            {agenda.length > 1 && <button type="button" className="one-btn one-btn-link" aria-label={`Remove point ${i + 1}`} onClick={() => setAgenda(agenda.filter((_, j) => j !== i))}>Remove</button>}
          </div>
        ))}
        <div><button type="button" className="one-btn one-btn-ghost" disabled={agenda.length >= 12} onClick={() => setAgenda([...agenda, ""])}>Add point</button></div>
        {errors.agenda && <div className="one-error">{errors.agenda}</div>}
      </fieldset>
    </>
  );
}

export function LoungeSection({ defaults, errors }: { defaults: { recap: string; lounge_notes: string; recording_url: string; materials: { title: string; url: string }[] }; errors: Record<string, string> }) {
  const [recap, setRecap] = useState(defaults.recap);
  const [notes, setNotes] = useState(defaults.lounge_notes);
  const [materials, setMaterials] = useState(defaults.materials.length ? defaults.materials : [{ title: "", url: "" }]);
  return (
    <>
      <div className="cf-field">
        <label htmlFor="recap">Public recap<Opt /></label>
        <textarea id="recap" name="recap" className="cf-input" rows={3} maxLength={4000} placeholder="What happened (up to 4000)" value={recap} onChange={(e) => setRecap(e.target.value)} />
        {errors.recap && <div className="one-error">{errors.recap}</div>}
      </div>
      <div className="cf-field">
        <label htmlFor="lounge_notes">Speaker notes and takeaways (lounge)<Opt /></label>
        <textarea id="lounge_notes" name="lounge_notes" className="cf-input" rows={3} maxLength={20000} placeholder="Up to 20000" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <div className={errors.lounge_notes ? "one-error" : "cf-help"}>{errors.lounge_notes ?? "Only students marked present can open this."}</div>
      </div>
      <div className="cf-grid2">
        <div className="cf-field">
          <label htmlFor="recording_url">Recording link<Opt /></label>
          <input id="recording_url" name="recording_url" type="url" className="cf-input" defaultValue={defaults.recording_url} placeholder="Drive, YouTube (unlisted), GitHub" />
          {errors.recording_url && <div className="one-error">{errors.recording_url}</div>}
        </div>
        <fieldset className="cf-field cf-materials">
          <legend>Materials<Opt /></legend>
          <input type="hidden" name="materials" value={JSON.stringify(materials)} />
          {materials.map((m, i) => (
            <div className="cf-point" key={i}>
              <div className="cf-mat">
                <input className="cf-input" maxLength={120} placeholder={i === 0 ? "Up to 20 links" : "Title, e.g. Slides"} aria-label={`Material ${i + 1} title`} value={m.title} onChange={(e) => setMaterials(materials.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                <input className="cf-input" type="url" placeholder="https://drive.google.com/…" aria-label={`Material ${i + 1} link`} value={m.url} onChange={(e) => setMaterials(materials.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
              </div>
              {materials.length > 1 && <button type="button" className="one-btn one-btn-link" aria-label={`Remove material ${i + 1}`} onClick={() => setMaterials(materials.filter((_, j) => j !== i))}>Remove</button>}
            </div>
          ))}
          <div><button type="button" className="one-btn one-btn-ghost" disabled={materials.length >= 20} onClick={() => setMaterials([...materials, { title: "", url: "" }])}>Add link</button></div>
          {errors.materials && <div className="one-error">{errors.materials}</div>}
        </fieldset>
      </div>
    </>
  );
}
