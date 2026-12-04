"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { saveTipAction, type TipState } from "./actions";

type Choices = { episodes: { id: number; episode_number: number | null; title: string | null }[]; speakers: { id: number; name: string }[]; domains: { key: string; label: string }[] };
type Initial = { text: string; episode_id: number | null; speaker_id: number | null; domain: string | null; is_tip_of_week: boolean; published: boolean };

// The tip form, laid out like board 35: tip text (500), episode, speaker, domain, tip of the week. Published stays as an extra (DC-185).
export function TipForm({ id, initial, choices }: { id: number | null; initial: Initial; choices: Choices }) {
  const [state, run, pending] = useActionState<TipState, FormData>(saveTipAction.bind(null, id), {});
  const [len, setLen] = useState(initial.text.length);
  return (
    <form action={run} noValidate className="tp-form">
      <div className="tp-field">
        <label className="tp-label" htmlFor="tip-text">Tip<span className="tp-req"> *</span></label>
        <textarea id="tip-text" name="text" className="tp-input" rows={1} maxLength={500} required defaultValue={initial.text} placeholder="Up to 500 characters" onChange={(e) => setLen(e.target.value.length)} />
        <div className="tp-count">{len} of 500</div>
      </div>
      <div className="tp-field">
        <label className="tp-label" htmlFor="tip-episode">From episode<span className="tp-opt"> optional</span></label>
        <select id="tip-episode" name="episode_id" className="tp-input" defaultValue={initial.episode_id ?? ""}>
          <option value="">None</option>
          {choices.episodes.map((e) => <option key={e.id} value={e.id}>Episode {e.episode_number}{e.title ? ` · ${e.title}` : ""}</option>)}
        </select>
      </div>
      <div className="tp-field">
        <label className="tp-label" htmlFor="tip-speaker">Speaker<span className="tp-opt"> optional</span></label>
        <select id="tip-speaker" name="speaker_id" className="tp-input" defaultValue={initial.speaker_id ?? ""}>
          <option value="">Not set</option>
          {choices.speakers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      <div className="tp-field">
        <label className="tp-label" htmlFor="tip-domain">Domain<span className="tp-opt"> optional</span></label>
        <select id="tip-domain" name="domain" className="tp-input" defaultValue={initial.domain ?? ""}>
          <option value="">Not set</option>
          {choices.domains.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
        </select>
      </div>
      <label className="tp-check"><input type="checkbox" name="is_tip_of_week" defaultChecked={initial.is_tip_of_week} /><span>Tip of the week (replaces the current one)</span></label>
      <label className="tp-check"><input type="checkbox" name="published" defaultChecked={initial.published} /><span>Published (shown on the website; leave unticked to keep a draft)</span></label>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      <div className="tp-btns">
        <button className="one-btn tp-btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save tip"}</button>
        <Link className="one-btn one-btn-ghost tp-btn" href="/tips">Cancel</Link>
      </div>
    </form>
  );
}
