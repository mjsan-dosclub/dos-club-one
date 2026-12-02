"use client";
import { useActionState } from "react";
import { ImageField } from "../events/image-field";
import { saveSpeakerAction, type SpeakerState } from "./actions";

type Initial = { name: string; honorific: string; designation: string; company: string; bio: string; linkedin_url: string; domains: string[]; is_published: boolean; photo_url: string };

// The speaker form, laid out and worded like the OSF Speakers admin: photo, honorific and name, designation and company, bio (1,200), LinkedIn, domains, shown on the website.
export function SpeakerForm({ id, initial, domains }: { id: number | null; initial: Initial; domains: { key: string; label: string }[] }) {
  const [state, run, pending] = useActionState<SpeakerState, FormData>(saveSpeakerAction.bind(null, id), {});
  return (
    <form action={run} noValidate className="one-card" style={{ maxWidth: 760 }}>
      <ImageField name="photo_url" label="Profile Photo" hint="Profile Photo (1:1)" kind="profile" current={initial.photo_url} />
      <div className="one-field"><label htmlFor="sp-honorific">Honorific</label><input id="sp-honorific" name="honorific" className="one-input" maxLength={20} defaultValue={initial.honorific} placeholder="Mr., Dr." /></div>
      <div className="one-field"><label htmlFor="sp-name">Name <span aria-hidden="true">*</span></label><input id="sp-name" name="name" className="one-input" maxLength={120} required defaultValue={initial.name} aria-invalid={!!state.error && /name/i.test(state.error)} /></div>
      <div className="one-field"><label htmlFor="sp-designation">Designation</label><input id="sp-designation" name="designation" className="one-input" maxLength={160} defaultValue={initial.designation} /></div>
      <div className="one-field"><label htmlFor="sp-company">Company</label><input id="sp-company" name="company" className="one-input" maxLength={160} defaultValue={initial.company} /></div>
      <div className="one-field">
        <label htmlFor="sp-bio">Bio</label>
        <textarea id="sp-bio" name="bio" className="one-input" rows={4} maxLength={1200} defaultValue={initial.bio} style={{ padding: 14 }} />
        <div className="one-help">Up to 1,200 characters.</div>
      </div>
      <div className="one-field"><label htmlFor="sp-linkedin">LinkedIn URL</label><input id="sp-linkedin" name="linkedin_url" type="url" className="one-input" maxLength={300} defaultValue={initial.linkedin_url} placeholder="https://www.linkedin.com/in/…" /></div>
      <fieldset className="one-field" style={{ border: 0, padding: 0, margin: "0 0 16px" }}>
        <legend className="one-label">Domains</legend>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          {domains.map((d) => <label key={d.key} style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><input type="checkbox" name="domains" value={d.key} defaultChecked={initial.domains.includes(d.key)} /> {d.label}</label>)}
          {domains.length === 0 && <span className="one-help">No domains yet. Add them under Platform → Domains.</span>}
        </div>
      </fieldset>
      <div className="one-field"><label style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><input type="checkbox" name="is_published" defaultChecked={initial.is_published} /> Show on the public website</label></div>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      <div className="one-actions"><button className="one-btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save speaker"}</button></div>
    </form>
  );
}
