"use client";
import Link from "next/link";
import { useActionState } from "react";
import { ImageField } from "../events/image-field";
import { saveSpeakerAction, type SpeakerState } from "./actions";

type Initial = { name: string; honorific: string; designation: string; company: string; bio: string; linkedin_url: string; domains: string[]; is_published: boolean; photo_url: string };

const Opt = () => <span className="sp-opt"> optional</span>;
const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

// The speaker form, laid out as board 29b: photo row, honorific and name, designation and company, bio (1,200), LinkedIn, domain chips, shown on the website.
export function SpeakerForm({ id, initial, domains }: { id: number | null; initial: Initial; domains: { key: string; label: string }[] }) {
  const [state, run, pending] = useActionState<SpeakerState, FormData>(saveSpeakerAction.bind(null, id), {});
  return (
    <form action={run} noValidate className="one-card sp-form">
      <ImageField name="photo_url" label="Profile Photo" hint="Profile Photo (1:1)" kind="profile" current={initial.photo_url} row={{ initials: initialsOf(initial.name), note: "JPEG, PNG or WebP. You crop it to a square." }} />
      <div className="sp-fields">
        <div className="sp-grid sp-grid-hon">
          <div><label htmlFor="sp-honorific">Honorific<Opt /></label><input id="sp-honorific" name="honorific" className="one-input" maxLength={20} defaultValue={initial.honorific} placeholder="Mr., Dr." /></div>
          <div><label htmlFor="sp-name">Name<span className="one-req"> *</span></label><input id="sp-name" name="name" className="one-input" maxLength={120} required defaultValue={initial.name} aria-invalid={!!state.error && /name/i.test(state.error)} /></div>
        </div>
        <div className="sp-grid">
          <div><label htmlFor="sp-designation">Designation<Opt /></label><input id="sp-designation" name="designation" className="one-input" maxLength={160} defaultValue={initial.designation} /></div>
          <div><label htmlFor="sp-company">Company<Opt /></label><input id="sp-company" name="company" className="one-input" maxLength={160} defaultValue={initial.company} /></div>
        </div>
        <div>
          <label htmlFor="sp-bio">Bio<Opt /></label>
          <textarea id="sp-bio" name="bio" className="one-input" rows={1} maxLength={1200} defaultValue={initial.bio} placeholder="0 of 1200" />
          <div className="sp-help">Shown on the speaker page.</div>
        </div>
        <div><label htmlFor="sp-linkedin">LinkedIn URL<Opt /></label><input id="sp-linkedin" name="linkedin_url" type="url" className="one-input" maxLength={300} defaultValue={initial.linkedin_url} placeholder="https://www.linkedin.com/in/..." /></div>
        <fieldset className="sp-domains">
          <legend>Domains</legend>
          <div className="sp-chips">
            {domains.map((d) => (
              <label key={d.key} className="sp-chip"><input type="checkbox" name="domains" value={d.key} defaultChecked={initial.domains.includes(d.key)} /><span className="sp-chip-box" aria-hidden="true" />{d.label}</label>
            ))}
            <Link href="/site-settings/domains" className="one-btn one-btn-ghost sp-add">+ Add domain</Link>
          </div>
        </fieldset>
        <label className="sp-show"><input type="checkbox" name="is_published" defaultChecked={initial.is_published} /><span className="sp-show-box" aria-hidden="true" /><span>Show on the public website</span></label>
        {state.error && <div role="alert" className="one-error">{state.error}</div>}
        <div className="sp-actions"><button className="one-btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save speaker"}</button><Link href="/speakers" className="one-btn one-btn-ghost">Cancel</Link></div>
      </div>
    </form>
  );
}
