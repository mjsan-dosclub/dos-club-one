"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { ImageField } from "../events/image-field";
import { FORMATS, REG_STATUSES } from "@/lib/validation/hackathon";
import type { HackathonRow } from "@/server/hackathons";
import { hackathonAction, type HackState } from "./actions";

const blank: HackathonRow = { id: "", title: "", organizer: "", officialUrl: "https://", bannerUrl: null, description: null, format: "", regStatus: "", city: null, country: null, startsOn: "", endsOn: "", regDeadline: null, prizeKind: "NOT_ANNOUNCED", currency: null, prizeValue: null, goodies: false, source: "MANUAL", state: "NEEDS_REVIEW", rewards: [], createdAt: "" };

function Text({ id, label, name, value, required, type = "text", placeholder, hint, max }: { id: string; label: string; name: string; value: string; required?: boolean; type?: string; placeholder?: string; hint?: string; max?: number }) {
  return (
    <div className="one-field">
      <label htmlFor={id}>{label} {required ? <span aria-hidden="true">*</span> : <span className="one-muted">optional</span>}</label>
      <input id={id} name={name} type={type} className="one-input" defaultValue={value} required={required} placeholder={placeholder} maxLength={max} autoComplete="off" />
      {hint && <div className="one-help">{hint}</div>}
    </div>
  );
}
function Pick({ id, label, name, value, options, required }: { id: string; label: string; name: string; value: string; options: Record<string, string>; required?: boolean }) {
  return (
    <div className="one-field">
      <label htmlFor={id}>{label} {required && <span aria-hidden="true">*</span>}</label>
      <select id={id} name={name} className="one-input" defaultValue={value} required={required}>
        <option value="">Choose…</option>
        {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </div>
  );
}

/** Canvas 62 (add) and 61b (review and edit): one form, the buttons decide what happens. */
export function HackathonForm({ initial, mode, back }: { initial?: HackathonRow; mode: "add" | "review" | "approved" | "hidden"; back?: "queue" }) {
  const e = initial ?? blank;
  const [state, run, pending] = useActionState<HackState, FormData>(hackathonAction, {});
  const [prize, setPrize] = useState(e.prizeKind);
  const [rewards, setRewards] = useState(e.rewards.length ? e.rewards : []);
  const set = (i: number, patch: Partial<(typeof rewards)[number]>) => setRewards((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const banner = (
    <>
      <input type="hidden" name="bannerUrl" value={e.bannerUrl ?? ""} />
      <ImageField name="bannerUrl" label="Banner image" hint="Banner image (16:9)" kind="hackathon" current={e.bannerUrl ?? ""} />
      <div className="one-help" style={{ marginTop: -6 }}>No custom image? A DeScience branded banner is generated from the title and organizer. PNG, JPG or WebP, up to 10 MB.</div>
    </>
  );
  const fields = (
    <>
      <div className="hk-two">
        <Text id="hk-title" label="Title" name="title" value={e.title} required max={200} />
        <Text id="hk-org" label="Organizer" name="organizer" value={e.organizer} required max={200} />
      </div>
      <Text id="hk-url" label="Official URL" name="officialUrl" value={e.officialUrl} required placeholder="https://" max={1000} />
      {back === "queue" && <input type="hidden" name="back" value="queue" />}
      {mode !== "add" && banner}
      <div className="one-field">
        <label htmlFor="hk-desc">Description <span className="one-muted">optional</span></label>
        <textarea id="hk-desc" name="description" className="one-input" rows={4} maxLength={2000} defaultValue={e.description ?? ""} placeholder="Short summary of the event" style={{ padding: 14 }} />
        <div className="one-help">Verify every claim against the official page. Nothing is published until you approve.</div>
      </div>
      <div className="hk-two">
        <Pick id="hk-format" label="Format" name="format" value={e.format} options={FORMATS} required />
        <Pick id="hk-reg" label="Registration status" name="regStatus" value={e.regStatus} options={REG_STATUSES} required />
        <Text id="hk-city" label="City" name="city" value={e.city ?? ""} max={100} />
        <Text id="hk-country" label="Country" name="country" value={e.country ?? ""} max={100} />
        <Text id="hk-start" label="Starts" name="startsOn" type="date" value={e.startsOn} required />
        <Text id="hk-end" label="Ends" name="endsOn" type="date" value={e.endsOn} required />
      </div>
      <Text id="hk-deadline" label="Registration deadline" name="regDeadline" type="date" value={e.regDeadline ?? ""} />
      <fieldset className="hk-set">
        <legend>Cash prize</legend>
        {([["AMOUNT", "Amount announced"], ["NOT_ANNOUNCED", "Cash prize not announced"], ["NONE", "No cash prize"]] as const).map(([k, l]) => (
          <label key={k} className="one-check"><input type="radio" name="prizeKind" value={k} checked={prize === k} onChange={() => setPrize(k)} /> {l}</label>
        ))}
        {prize === "AMOUNT" && (
          <div className="hk-two">
            <Text id="hk-cur" label="Currency" name="currency" value={e.currency ?? ""} placeholder="INR" max={3} />
            <Text id="hk-val" label="Prize value" name="prizeValue" type="number" value={e.prizeValue === null ? "" : String(e.prizeValue)} />
          </div>
        )}
        <label className="one-check"><input type="checkbox" name="goodies" defaultChecked={e.goodies} /> Goodies / swag will be provided</label>
        <div className="one-help">Enter a prize amount only when the organizer has announced it. Amounts are never converted automatically.</div>
      </fieldset>
      <fieldset className="hk-set">
        <legend>Prizes and rewards</legend>
        <div className="one-help">Add cash and non-cash items from the official event page. Keep referral promotions out of this list.</div>
        {rewards.map((r, i) => (
          <div key={i} className="hk-reward">
            <select name="reward_kind" aria-label="Reward type" className="one-input" value={r.kind} onChange={(ev) => set(i, { kind: ev.target.value })}><option value="CASH">Cash</option><option value="NON_CASH">Non-cash</option></select>
            <input name="reward_label" aria-label="Reward name" className="one-input" placeholder="e.g. First prize" maxLength={120} value={r.label} onChange={(ev) => set(i, { label: ev.target.value })} />
            <input name="reward_details" aria-label="Reward details" className="one-input" placeholder="Details (optional)" maxLength={300} value={r.details ?? ""} onChange={(ev) => set(i, { details: ev.target.value })} />
            <button type="button" className="one-btn one-btn-ghost" onClick={() => setRewards((x) => x.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <div><button type="button" className="one-btn one-btn-ghost" disabled={rewards.length >= 20} onClick={() => setRewards((x) => [...x, { kind: "CASH", label: "", details: "" }])}>Add reward</button></div>
      </fieldset>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      <div className="one-actions hk-actions">
        {mode === "add" && <button className="one-btn" name="intent" value="create" type="submit" disabled={pending}>{pending ? "Saving…" : "Add to review queue"}</button>}
        {mode === "review" && <button className="one-btn" name="intent" value="approve" type="submit" disabled={pending}>Approve and publish</button>}
        {mode === "approved" && <button className="one-btn" name="intent" value="save" type="submit" disabled={pending}>Save changes</button>}
        {mode === "hidden" && <button className="one-btn" name="intent" value="review" type="submit" disabled={pending}>Send back to review</button>}
        {mode === "review" && <button className="one-btn one-btn-ghost" name="intent" value="save" type="submit" disabled={pending}>Save corrections</button>}
        {(mode === "review" || mode === "approved") && <button className="one-btn one-btn-ghost" name="intent" value="hide" type="submit" disabled={pending}>Hide event</button>}
        {mode === "add" && <Link className="one-btn one-btn-ghost" href="/hackathons/events">Cancel</Link>}
      </div>
    </>
  );
  return (
    <form action={run} noValidate className={mode === "add" ? "hk-form hk-add" : "hk-form"} aria-label={mode === "add" ? "Add hackathon" : "Event details"}>
      <input type="hidden" name="id" value={e.id} />
      {mode === "add" ? (
        <>
          <div className="one-card"><div className="hk-inner">{fields}</div></div>
          <div className="one-card hk-side">{banner}</div>
        </>
      ) : fields}
    </form>
  );
}
