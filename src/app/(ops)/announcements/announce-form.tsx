"use client";
import { useActionState, useState } from "react";
import { Select } from "@/components/select";
import { ANNOUNCEMENT_TYPES, MESSAGE_MAX } from "@/lib/validation/announcement";
import { audienceAction, sendAnnouncementAction, type AnnounceState } from "./actions";

type Opt = { id: string; name: string };

/** Canvas 53: the form on the left, the phone-style preview on the right. */
export function AnnounceForm({ roles, skills, today }: { roles: Opt[]; skills: Opt[]; today: string }) {
  const [state, run, pending] = useActionState<AnnounceState, FormData>(sendAnnouncementAction, {});
  const [type, setType] = useState<"NEW_ROLE" | "NEW_SKILL">("NEW_ROLE");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<"now" | "schedule">("now");
  const [count, setCount] = useState<number | null>(null);
  const list = type === "NEW_ROLE" ? roles : skills;
  const name = list.find((o) => o.id === subject)?.name ?? "";
  async function pick(t: "NEW_ROLE" | "NEW_SKILL", s: string) {
    setCount(null);
    if (s) setCount(await audienceAction(t, s));
  }
  return (
    <form action={run} noValidate className="ann-grid" aria-labelledby="ann-h">
      <div className="one-card">
        <h2 id="ann-h" style={{ marginTop: 0 }}>New announcement</h2>
        <div className="one-field">
          <label htmlFor="ann-type">Type <span aria-hidden="true">*</span></label>
          <Select id="ann-type" name="type" value={type} onChange={(v) => { const t = v as "NEW_ROLE" | "NEW_SKILL"; setType(t); setSubject(""); setCount(null); }} options={Object.entries(ANNOUNCEMENT_TYPES).map(([value, label]) => ({ value, label }))} required />
        </div>
        <div className="one-field">
          <label htmlFor="ann-subject">{type === "NEW_ROLE" ? "Role" : "Skill"} <span aria-hidden="true">*</span></label>
          <Select id="ann-subject" growing name="subjectId" value={subject} onChange={(v) => { setSubject(v); void pick(type, v); }} options={list.map((o) => ({ value: o.id, label: o.name }))} placeholder={type === "NEW_ROLE" ? "Choose a role" : "Choose a skill"} required />
          {state.error?.includes("role or skill") && <div role="alert" className="one-error">{state.error}</div>}
        </div>
        <div className="one-field">
          <span className="one-label">Who gets it</span>
          <div className="one-help" aria-live="polite">{!subject ? "Choose a role or skill first." : count === null ? "Counting…" : type === "NEW_ROLE" ? `Students targeting this role (${count})` : `Students whose target role needs this skill (${count})`}</div>
        </div>
        <div className="one-field">
          <label htmlFor="ann-msg">Message <span aria-hidden="true">*</span></label>
          <textarea id="ann-msg" name="message" className="one-input" rows={3} maxLength={MESSAGE_MAX} required value={message} onChange={(e) => setMessage(e.target.value)} style={{ padding: 14 }} />
          <div className="one-help">{message.length} of {MESSAGE_MAX} characters</div>
        </div>
        <label className="one-check"><input type="checkbox" name="showBanner" /> Also show a banner on My record</label>
        <label className="one-check"><input type="checkbox" name="sendPush" /> Send as push notification</label>
        <fieldset className="one-field" style={{ border: 0, padding: 0, margin: "12px 0 0" }}>
          <legend className="one-label">When</legend>
          <label className="one-check"><input type="radio" name="mode" value="now" checked={mode === "now"} onChange={() => setMode("now")} /> Send now</label>
          <label className="one-check"><input type="radio" name="mode" value="schedule" checked={mode === "schedule"} onChange={() => setMode("schedule")} /> Schedule</label>
          {mode === "schedule" && (
            <div className="one-field">
              <label htmlFor="ann-date">Send on <span aria-hidden="true">*</span></label>
              <input id="ann-date" name="scheduledFor" type="date" min={today} className="one-input" required />
              <div className="one-help">Scheduled announcements go out in the daily run, on that date.</div>
            </div>
          )}
        </fieldset>
        {state.error && !state.error.includes("role or skill") && <div role="alert" className="one-error">{state.error}</div>}
        {state.ok && <div role="status" className="flash"><span className="flash-icon" aria-hidden="true">✓</span><span>{state.ok}</span></div>}
        <div className="one-actions"><button className="one-btn" type="submit" disabled={pending}>{pending ? "Sending…" : mode === "now" ? "Send now" : "Schedule"}</button></div>
      </div>
      <aside className="one-card ann-prev" aria-label="Preview">
        <span className="one-eyebrow">Preview</span>
        <div className="ann-push">
          <span className="ann-push-app">DOS</span>
          <b>{name ? (type === "NEW_ROLE" ? `New role: ${name}` : `New skill: ${name}`) : "Title appears here"}</b>
          <span>{message || "Your message appears here."}</span>
          <span className="one-muted">now</span>
        </div>
      </aside>
    </form>
  );
}
