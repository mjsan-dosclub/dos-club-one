"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { DatePicker } from "@/components/admin/date-picker";
import { TimePicker } from "@/components/admin/time-picker";
import type { EventFormState } from "./actions";
import { LoungeSection, SpeakersSection, type DomainChoice, type SpeakerChoice } from "./event-sections";
import { ImageField } from "./image-field";
import { RichTextField } from "./rich-text-field";

const Req = () => <span className="one-req" aria-hidden="true"> *</span>;
const Opt = () => <span className="one-muted" style={{ fontWeight: 400 }}> (optional)</span>;

export type EventDefaults = Record<string, string> & { is_test?: string; is_silent?: string; is_registration_open?: string };
export type EventExtras = { speakers: SpeakerChoice[]; domains: DomainChoice[]; speakerIds: number[]; agenda: string[]; materials: { title: string; url: string }[] };

/** Create and Edit event in the OSF layout and wording (AdminEpisodeForm), with the certificate title added (DC-049). Field names are OSF's. */
export function EventForm({ action, defaults, editing, lockedNote, extras }: { action: (p: EventFormState, fd: FormData) => Promise<EventFormState>; defaults: EventDefaults; editing: boolean; lockedNote?: string; extras: EventExtras }) {
  const [state, run, pending] = useActionState<EventFormState, FormData>(action, {});
  const e = state.errors ?? {};
  const v = { ...defaults, ...(state.values ?? {}) };
  const [mode, setMode] = useState(v.event_mode ?? "Online");
  const text = (k: string, label: string, req: boolean, props: Record<string, unknown> = {}, help?: string) => (
    <div className="one-field">
      <label htmlFor={k}>{label}{req ? <Req /> : <Opt />}</label>
      <input id={k} name={k} className="one-input" defaultValue={v[k] ?? ""} aria-invalid={!!e[k]} aria-describedby={`${k}-h`} {...props} />
      <div id={`${k}-h`} className={e[k] ? "one-error" : "one-help"}>{e[k] ?? help ?? ""}</div>
    </div>
  );
  return (
    <form action={run} className="ef" noValidate>
      <h1 className="ef-title">{editing ? "Edit event" : "Create event"}</h1>
      <p className="one-sub">All event details on one page. Save when you&apos;re done.</p>
      {e.form && <div role="alert" className="one-error ef-alert">{e.form}</div>}
      {lockedNote && <div className="one-help">{lockedNote}</div>}

      <section className="ef-sec" aria-labelledby="ep-basics">
        <h2 id="ep-basics">Basics</h2><p className="ef-sub">Episode number, title, mode and Zoom meeting.</p>
        <div className="ef-grid2">
          {text("episode_number", "Episode Number", true, { type: "number", inputMode: "numeric", placeholder: "e.g. 42", required: true })}
          {text("title", "Title", true, { placeholder: "e.g. Building a Scalable Backend", required: true })}
        </div>
        <div className="ef-grid2">
          <div className="one-field">
            <label htmlFor="event_mode">Event Mode</label>
            <select id="event_mode" name="event_mode" className="one-input" value={mode} onChange={(ev) => setMode(ev.target.value)}>
              <option value="Online">Online</option><option value="Offline">Offline</option>
              {mode === "Hybrid" && <option value="Hybrid">Hybrid</option>}
            </select>
          </div>
        </div>
        {text("certificate_title", "Certificate title", true, { maxLength: 60, placeholder: "e.g. Building a Scalable Backend" }, "Printed on the certificate after “for participating at Opensource Friday Session on”. Up to 60 characters. Separate from the event title.")}
      </section>

      <section className="ef-sec" aria-labelledby="ep-schedule">
        <h2 id="ep-schedule">Schedule</h2><p className="ef-sub">All times are India Standard Time (IST).</p>
        {mode === "Online" && (
          <div className="one-field">
            <label htmlFor="zoom_meeting_id">Zoom Meeting ID<Opt /></label>
            <input id="zoom_meeting_id" name="zoom_meeting_id" className="one-input" inputMode="numeric" maxLength={11} placeholder="e.g. 12345678901" defaultValue={v.zoom_meeting_id ?? ""} aria-invalid={!!e.zoom_meeting_id} aria-describedby="zoom_meeting_id-h" />
            {e.zoom_meeting_id && <div id="zoom_meeting_id-h" className="one-error">{e.zoom_meeting_id}</div>}
            <p className="one-help">Use a scheduled Zoom meeting with registration and automatic approval enabled. Its date, start time and duration must match this episode. Students will be added automatically and receive their confirmation email directly from Zoom. Leave blank for events without Zoom.</p>
            <p className="one-help">To reschedule, update the meeting in Zoom first, then save this episode. Existing confirmations are not resent automatically. Running invitation campaigns will pause for review.</p>
          </div>
        )}
        <div className="ef-grid3">
          <div className="one-field">
            <label htmlFor="event_date">Event Date (IST)<Req /></label>
            <DatePicker id="event_date" name="event_date" defaultValue={v.event_date ?? ""} required invalid={!!e.event_date} describedBy="event_date-h" />
          </div>
          <div className="one-field">
            <label htmlFor="startTime">Start Time (IST)<Req /></label>
            <TimePicker id="startTime" name="startTime" defaultValue={v.startTime ?? ""} placeholder="Start time" required invalid={!!e.startTime} describedBy="event_date-h" />
          </div>
          <div className="one-field">
            <label htmlFor="endTime">End Time (IST)<Req /></label>
            <TimePicker id="endTime" name="endTime" defaultValue={v.endTime ?? ""} placeholder="End time" required invalid={!!e.endTime} describedBy="event_date-h" />
          </div>
        </div>
        <div id="event_date-h" className={e.event_date || e.startTime ? "one-error" : "one-help"}>{e.event_date ?? e.startTime ?? "Same day, after the start time. Registration closes 30 minutes after the start."}</div>
      </section>

      <section className="ef-sec" aria-labelledby="ep-people">
        <h2 id="ep-people">Speakers, presenter and photos</h2><p className="ef-sub">Pick speakers for the website, then check the presenter fields and photos.</p>
        <SpeakersSection speakers={extras.speakers} domains={extras.domains} defaultIds={extras.speakerIds} defaultDomain={v.domain ?? ""} defaultBlurb={v.short_blurb ?? ""} defaultAgenda={extras.agenda} errors={e} />
        <div className="ef-grid2" style={{ marginTop: 14 }}>
          {text("presenter_name", "Name", true, { placeholder: "e.g. Jane Doe" })}
          {text("presenter_designation", "Designation", false, { placeholder: "e.g. Senior Software Engineer" })}
        </div>
        <div className="ef-grid2">
          <ImageField name="presenter_photo_url" label="Profile Photo" hint="Profile Photo (1:1)" kind="profile" current={defaults.presenter_photo_url ?? ""} error={e.presenter_photo_url} />
          <ImageField name="cover_photo_url" label="Event banner" hint="Banner (16:9) · website and social sharing" kind="cover" current={defaults.cover_photo_url ?? ""} error={e.cover_photo_url} />
        </div>
      </section>

      <section className="ef-sec" aria-labelledby="ep-details">
        <h2 id="ep-details">Description and settings</h2><p className="ef-sub">Link preview text, full description, test event and silent mode.</p>
        <div className="ef-box">
          <label className="ef-check"><input type="checkbox" name="is_test" defaultChecked={v.is_test === "on"} disabled={editing} /> <b>Test event (disposable sample)</b></label>
          {editing && v.is_test === "on" && <input type="hidden" name="is_test" value="on" />}
          <p className="one-help">Choose only for testing. Test events can be trashed after they end. This choice is fixed at creation; Silent mode controls notifications separately.</p>
        </div>
        <div className="ef-box">
          <label className="ef-check"><input type="checkbox" name="is_silent" defaultChecked={v.is_silent === "on"} /> <b>Silent mode (no push notifications)</b></label>
          <p className="one-help">Suppresses subscriber announcements, 30-minute reminders, and starting-now alerts for this episode. Zoom registration and Zoom confirmation emails continue normally. This application sends no emails. The episode remains visible on the public website.</p>
        </div>
        {editing && (
          <div className="ef-box"><label className="ef-check"><input type="checkbox" name="is_registration_open" defaultChecked={v.is_registration_open !== "off"} /> <b>Registration open</b></label></div>
        )}
        <div className="one-field">
          <label htmlFor="meta_description">Meta Description (Social Media Link Preview)</label>
          <p className="one-help" style={{ marginTop: 0 }}>This short description appears when sharing the link on WhatsApp, LinkedIn, etc. Keep it around 160 characters.</p>
          <textarea id="meta_description" name="meta_description" className="one-input" rows={2} defaultValue={v.meta_description ?? ""} placeholder="E.g., Join our Open Source Friday session on AI Leadership and discover how to advance your career..." aria-invalid={!!e.meta_description} />
          {e.meta_description && <div className="one-error">{e.meta_description}</div>}
        </div>
        <RichTextField name="description" label="Description (Full Content)" defaultValue={v.description ?? ""} error={e.description} />
      </section>

      <section className="ef-sec" aria-labelledby="ep-after">
        <h2 id="ep-after">After the episode</h2><p className="ef-sub">Fill this in once the episode has run. It powers the episode&apos;s recap page and attendee lounge.</p>
        <LoungeSection defaults={{ recap: v.recap ?? "", lounge_notes: v.lounge_notes ?? "", recording_url: v.recording_url ?? "", materials: extras.materials }} errors={e} />
      </section>

      <div className="ef-foot">
        <Link className="one-btn one-btn-ghost" href="/events">Cancel</Link>
        <button className="one-btn" type="submit" disabled={pending}>{pending ? "Saving…" : editing ? "Save Changes" : "Create Episode"}</button>
      </div>
    </form>
  );
}
