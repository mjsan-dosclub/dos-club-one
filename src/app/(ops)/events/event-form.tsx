"use client";
import Link from "next/link";
import { useActionState } from "react";
import type { EventFormState } from "./actions";
import { DatePicker } from "@/components/admin/date-picker";
import { ImageField } from "./image-field";
import { LoungeSection, SpeakersSection, type DomainChoice, type SpeakerChoice } from "./event-sections";
import { RichTextField } from "./rich-text-field";

const Req = () => <span className="one-req" aria-hidden="true"> *</span>;
const Opt = () => <span className="one-muted" style={{ fontWeight: 400 }}> optional</span>;

export type EventDefaults = Record<string, string> & { is_test?: string; is_silent?: string; is_registration_open?: string };
export type EventExtras = { speakers: SpeakerChoice[]; domains: DomainChoice[]; speakerIds: number[]; agenda: string[]; materials: { title: string; url: string }[] };

/** One form for Create and Edit event (OSF AdminEpisodeForm). Field names are OSF's. */
export function EventForm({ action, defaults, editing, lockedNote, extras }: { action: (p: EventFormState, fd: FormData) => Promise<EventFormState>; defaults: EventDefaults; editing: boolean; lockedNote?: string; extras: EventExtras }) {
  const [state, run, pending] = useActionState<EventFormState, FormData>(action, {});
  const e = state.errors ?? {};
  const v = { ...defaults, ...(state.values ?? {}) };
  const f = (k: string, label: string, req: boolean, props: Record<string, unknown> = {}, help?: string) => (
    <div className="one-field">
      <label htmlFor={k}>{label}{req ? <Req /> : <Opt />}</label>
      <input id={k} name={k} className="one-input" defaultValue={v[k] ?? ""} aria-invalid={!!e[k]} aria-describedby={`${k}-h`} {...props} />
      <div id={`${k}-h`} className={e[k] ? "one-error" : "one-help"}>{e[k] ?? help ?? ""}</div>
    </div>
  );
  return (
    <form action={run} className="one-card" style={{ maxWidth: 860, padding: 28 }} noValidate>
      {e.form && <div role="alert" className="one-error" style={{ marginBottom: 12 }}>{e.form}</div>}
      {lockedNote && <div className="one-help" style={{ marginBottom: 12 }}>{lockedNote}</div>}
      <h3>Basics</h3>
      <div className="one-grid-2">
        {f("episode_number", "Episode Number", true, { type: "number", inputMode: "numeric", placeholder: "e.g. 42", required: true })}
        {f("title", "Title", true, { placeholder: "e.g. Building a Scalable Backend", required: true })}
        <div className="one-field">
          <label htmlFor="event_mode">Event Mode</label>
          <select id="event_mode" name="event_mode" className="one-input" defaultValue={v.event_mode ?? "Online"}>
            <option value="Online">Online</option><option value="Offline">Offline</option><option value="Hybrid">Hybrid</option>
          </select>
        </div>
        {f("zoom_meeting_id", "Zoom Meeting ID", false, { inputMode: "numeric", maxLength: 11, placeholder: "e.g. 12345678901" }, "9 to 11 digits. Zoom is checked and connected in the next milestone.")}
      </div>
      <h3 style={{ marginTop: 18 }}>Schedule (IST)</h3>
      <div className="one-grid-2">
        <div className="one-field">
          <label htmlFor="event_date">Event Date (IST)<Req /></label>
          <DatePicker id="event_date" name="event_date" defaultValue={v.event_date ?? ""} required invalid={!!e.event_date} describedBy="event_date-h" />
          <div id="event_date-h" className={e.event_date ? "one-error" : "one-help"}>{e.event_date ?? ""}</div>
        </div>
        <div />
        {f("startTime", "Start Time (IST)", true, { type: "time", required: true })}
        {f("endTime", "End Time (IST)", true, { type: "time", required: true }, "Same day, after the start time. Registration closes 30 minutes after the start.")}
      </div>
      <SpeakersSection speakers={extras.speakers} domains={extras.domains} defaultIds={extras.speakerIds} defaultDomain={v.domain ?? ""} defaultBlurb={v.short_blurb ?? ""} defaultAgenda={extras.agenda} errors={e} />
      <h3 style={{ marginTop: 18 }}>Presenter</h3>
      <div className="one-grid-2">
        {f("presenter_name", "Name", true, { placeholder: "e.g. Jane Doe" })}
        {f("presenter_designation", "Designation", false, { placeholder: "e.g. Senior Software Engineer" })}
        <ImageField name="presenter_photo_url" label="Profile photo" kind="profile" current={defaults.presenter_photo_url ?? ""} error={e.presenter_photo_url} help="Square. JPG, PNG or WebP." />
        <ImageField name="cover_photo_url" label="Event banner" kind="cover" current={defaults.cover_photo_url ?? ""} error={e.cover_photo_url} help="Wide (16:9). Cropped from the centre." />
        <ImageField name="past_cover_photo_url" label="Past event banner" kind="past_cover" current={defaults.past_cover_photo_url ?? ""} error={e.past_cover_photo_url} help="Wide (16:9). Shown after the event." />
      </div>
      <h3 style={{ marginTop: 18 }}>Description and settings</h3>
      <div className="one-field">
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" name="is_test" defaultChecked={v.is_test === "on"} disabled={editing} /> Test event (disposable sample)</label>
        {editing && v.is_test === "on" && <input type="hidden" name="is_test" value="on" />}
        <div className="one-help">Choose only for testing. Fixed when the event is created.</div>
      </div>
      <div className="one-field">
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" name="is_silent" defaultChecked={v.is_silent === "on"} /> Silent mode (no push notifications)</label>
        <div className="one-help">Stops subscriber announcements, reminders and starting-now alerts for this event.</div>
      </div>
      {editing && (
        <div className="one-field">
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" name="is_registration_open" defaultChecked={v.is_registration_open !== "off"} /> Registration open</label>
        </div>
      )}
      <div className="one-field">
        <label htmlFor="meta_description">Meta Description (link preview)<Opt /></label>
        <textarea id="meta_description" name="meta_description" className="one-input" rows={2} defaultValue={v.meta_description ?? ""} placeholder="Shown when the link is shared on WhatsApp or LinkedIn. About 160 characters." aria-invalid={!!e.meta_description} />
        {e.meta_description && <div className="one-error">{e.meta_description}</div>}
      </div>
      <RichTextField name="description" label="Description (full content)" optional defaultValue={v.description ?? ""} error={e.description} />
      <LoungeSection defaults={{ recap: v.recap ?? "", lounge_notes: v.lounge_notes ?? "", recording_url: v.recording_url ?? "", materials: extras.materials }} errors={e} />
      <div className="one-actions">
        <button className="one-btn" type="submit" disabled={pending}>{pending ? "Saving…" : editing ? "Save changes" : "Create event"}</button>
        <Link className="one-btn one-btn-ghost" href="/events">Cancel</Link>
      </div>
    </form>
  );
}
