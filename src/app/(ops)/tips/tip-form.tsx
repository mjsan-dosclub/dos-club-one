"use client";
import { useActionState } from "react";
import { saveTipAction, type TipState } from "./actions";

type Choices = { episodes: { id: number; episode_number: number | null; title: string | null }[]; speakers: { id: number; name: string }[]; domains: { key: string; label: string }[] };
type Initial = { text: string; episode_id: number | null; speaker_id: number | null; domain: string | null; is_tip_of_week: boolean; published: boolean };

// The tip form, laid out and worded like the OSF Tips admin: tip text (500), episode, speaker, domain, tip of the week, published.
export function TipForm({ id, initial, choices }: { id: number | null; initial: Initial; choices: Choices }) {
  const [state, run, pending] = useActionState<TipState, FormData>(saveTipAction.bind(null, id), {});
  return (
    <form action={run} noValidate className="one-card" style={{ maxWidth: 760 }}>
      <div className="one-field">
        <label htmlFor="tip-text">Tip <span aria-hidden="true">*</span></label>
        <textarea id="tip-text" name="text" className="one-input" rows={4} maxLength={500} required defaultValue={initial.text} placeholder="One practical tip, up to 500 characters" style={{ padding: 14 }} />
        <div className="one-help">Up to 500 characters.</div>
      </div>
      <div className="one-field">
        <label htmlFor="tip-episode">Episode</label>
        <select id="tip-episode" name="episode_id" className="one-input" defaultValue={initial.episode_id ?? ""}>
          <option value="">No episode</option>
          {choices.episodes.map((e) => <option key={e.id} value={e.id}>Episode {e.episode_number}{e.title ? ` · ${e.title}` : ""}</option>)}
        </select>
      </div>
      <div className="one-field">
        <label htmlFor="tip-speaker">Speaker</label>
        <select id="tip-speaker" name="speaker_id" className="one-input" defaultValue={initial.speaker_id ?? ""}>
          <option value="">No speaker</option>
          {choices.speakers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      <div className="one-field">
        <label htmlFor="tip-domain">Domain</label>
        <select id="tip-domain" name="domain" className="one-input" defaultValue={initial.domain ?? ""}>
          <option value="">No domain</option>
          {choices.domains.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
        </select>
      </div>
      <div className="one-field"><label style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><input type="checkbox" name="is_tip_of_week" defaultChecked={initial.is_tip_of_week} /> Tip of the week (replaces the current one)</label></div>
      <div className="one-field"><label style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><input type="checkbox" name="published" defaultChecked={initial.published} /> Published (shown on the website; leave unticked to keep a draft)</label></div>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      <div className="one-actions"><button className="one-btn" type="submit" disabled={pending}>{pending ? "Saving…" : id === null ? "Add tip" : "Save tip"}</button></div>
    </form>
  );
}
