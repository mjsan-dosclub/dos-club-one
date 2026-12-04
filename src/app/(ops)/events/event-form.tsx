"use client";
import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { DatePicker } from "@/components/admin/date-picker";
import { TimePicker } from "@/components/admin/time-picker";
import type { EventFormState } from "./actions";
import { LoungeSection, SpeakersSection, type DomainChoice, type SpeakerChoice } from "./event-sections";
import { ImageField } from "./image-field";
import { RichTextField } from "./rich-text-field";

const Req = () => <span className="cf-req" aria-hidden="true"> *</span>;
const Opt = () => <span className="cf-opt"> optional</span>;

export type EventDefaults = Record<string, string> & { is_test?: string; is_silent?: string; is_registration_open?: string };
export type EventExtras = { speakers: SpeakerChoice[]; domains: DomainChoice[]; speakerIds: number[]; agenda: string[]; materials: { title: string; url: string }[] };

/** Create and Edit event in the OSF layout and wording (AdminEpisodeForm), with the certificate title added (DC-049). Field names are OSF's. */
export function EventForm({ action, defaults, editing, lockedNote, extras }: { action: (p: EventFormState, fd: FormData) => Promise<EventFormState>; defaults: EventDefaults; editing: boolean; lockedNote?: string; extras: EventExtras }) {
  const [state, run, pending] = useActionState<EventFormState, FormData>(action, {});
  const e = state.errors ?? {};
  const v = { ...defaults, ...(state.values ?? {}) };
  const [mode, setMode] = useState(v.event_mode ?? "Online");
  const [cert, setCert] = useState(v.certificate_title ?? "");
  const [epNo, setEpNo] = useState(v.episode_number ?? "");
  const [meta, setMeta] = useState(v.meta_description ?? "");
  const field = (k: string, label: string, mark: ReactNode, props: Record<string, unknown> = {}, help?: ReactNode) => (
    <div className="cf-field">
      <label htmlFor={k}>{label}{mark}</label>
      <input id={k} name={k} className="cf-input" defaultValue={v[k] ?? ""} aria-invalid={!!e[k]} aria-describedby={`${k}-h`} {...props} />
      <div id={`${k}-h`} className={e[k] ? "one-error" : "cf-help"}>{e[k] ?? help ?? ""}</div>
    </div>
  );
  const card = (id: string, title: string, sub: string, children: ReactNode) => (
    <section className="one-card cf-card" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <div className="one-sub">{sub}</div>
      <div className="cf-body">{children}</div>
    </section>
  );
  return (
    <form action={run} className="cf" noValidate>
      <div className="cf-head">
        <div>
          <h1>{editing ? "Edit event" : "Create event"}</h1>
          <div className="one-sub">All event details on one page. Fields marked * are required.</div>
        </div>
        <div />
      </div>
      {e.form && <div role="alert" className="one-error ef-alert">{e.form}</div>}
      {lockedNote && <div className="one-help">{lockedNote}</div>}
      <div className="cf-stack">
        {card("ep-basics", "Basics", "Episode number, title, mode and Zoom meeting.", <>
          <div className="cf-grid-13">
            {field("episode_number", "Episode Number", <Req />, { type: "number", inputMode: "numeric", placeholder: "e.g. 42", required: true, onChange: (ev: React.ChangeEvent<HTMLInputElement>) => setEpNo(ev.target.value) })}
            {field("title", "Title", <Req />, { placeholder: "e.g. Building a Scalable Backend", required: true })}
          </div>
          <div className="cf-field">
            <div className="cf-label" id="mode-l">Event Mode</div>
            <div className="cf-modes" role="radiogroup" aria-labelledby="mode-l">
              {["Online", "Offline", ...(mode === "Hybrid" ? ["Hybrid"] : [])].map((m) => (
                <label key={m} className={`one-badge ${mode === m ? "one-badge-ok" : "one-badge-muted"}`}>
                  <input type="radio" name="event_mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="sr-only" />{m}
                </label>
              ))}
            </div>
          </div>
          {mode === "Online" && (
            <div className="cf-field">
              <label htmlFor="zoom_meeting_id">Zoom Meeting ID<Opt /></label>
              <input id="zoom_meeting_id" name="zoom_meeting_id" className="cf-input" inputMode="numeric" maxLength={11} placeholder="e.g. 12345678901" defaultValue={v.zoom_meeting_id ?? ""} aria-invalid={!!e.zoom_meeting_id} aria-describedby="zoom_meeting_id-h" />
              <div id="zoom_meeting_id-h" className={e.zoom_meeting_id ? "one-error" : "cf-help"}>{e.zoom_meeting_id ?? "Use a scheduled Zoom meeting with registration and automatic approval. Its date, start time and duration must match. To reschedule, update the meeting in Zoom first, then save this episode."}</div>
            </div>
          )}
        </>)}

        {card("ep-schedule", "Schedule", "All times are India Standard Time (IST).", <>
          <div className="cf-grid3">
            <div className="cf-field">
              <label htmlFor="event_date">Event Date (IST)<Req /></label>
              <DatePicker id="event_date" name="event_date" defaultValue={v.event_date ?? ""} required invalid={!!e.event_date} describedBy="event_date-h" />
            </div>
            <div className="cf-field">
              <label htmlFor="startTime">Start Time (IST)<Req /></label>
              <TimePicker id="startTime" name="startTime" defaultValue={v.startTime ?? ""} placeholder="Start time" required invalid={!!e.startTime} describedBy="event_date-h" />
            </div>
            <div className="cf-field">
              <label htmlFor="endTime">End Time (IST)<Req /></label>
              <TimePicker id="endTime" name="endTime" defaultValue={v.endTime ?? ""} placeholder="End time" required invalid={!!e.endTime} describedBy="event_date-h" />
            </div>
          </div>
          {(e.event_date || e.startTime || e.endTime) && <div id="event_date-h" className="one-error">{e.event_date ?? e.startTime ?? e.endTime}</div>}
        </>)}

        {card("ep-people", "Speakers, presenter and photos", "Pick speakers for the website, then check the presenter fields and photos.", <>
          <SpeakersSection speakers={extras.speakers} domains={extras.domains} defaultIds={extras.speakerIds} defaultDomain={v.domain ?? ""} defaultBlurb={v.short_blurb ?? ""} defaultAgenda={extras.agenda} errors={e} />
          <div className="cf-grid3">
            {field("presenter_name", "Name", <Req />, { placeholder: "e.g. Jane Doe" })}
            {field("presenter_designation", "Designation", <Opt />, { placeholder: "e.g. Senior Software Engineer" })}
            <ImageField name="presenter_photo_url" label="Profile Photo" hint="Profile Photo (1:1)" mark={<Opt />} placeholder="Upload and crop" kind="profile" current={defaults.presenter_photo_url ?? ""} error={e.presenter_photo_url} />
          </div>
          <ImageField name="cover_photo_url" label="Event banner" hint="Banner (16:9)" mark={<Opt />} placeholder="Website and social sharing" kind="cover" current={defaults.cover_photo_url ?? ""} error={e.cover_photo_url} />
        </>)}

        <div className="cf-cert">
          <span className="one-badge one-badge-ok">New in DOS Club One</span>
          <div className="cf-cert-body">
            <div className="cf-field">
              <label htmlFor="certificate_title">Certificate title (printed on certificate)<Req /></label>
              <input id="certificate_title" name="certificate_title" className="cf-input" maxLength={60} value={cert} onChange={(ev) => setCert(ev.target.value)} aria-invalid={!!e.certificate_title} aria-describedby="certificate_title-h" />
              <div id="certificate_title-h" className={e.certificate_title ? "one-error" : "cf-help"}>{e.certificate_title ?? `${cert.length} of 60 characters. Written and approved here, separate from the event title.`}</div>
            </div>
            <div className="cf-cert-line">Files and LinkedIn will show: EP {epNo || "…"} – Open Source Friday Participation Certificate</div>
          </div>
        </div>

        {card("ep-details", "Description and settings", "Link preview text, full description, test event and silent mode.", <>
          <label className="cf-check"><input type="checkbox" name="is_test" defaultChecked={v.is_test === "on"} disabled={editing} /><span>Test event (disposable sample). Fixed at creation.</span></label>
          {editing && v.is_test === "on" && <input type="hidden" name="is_test" value="on" />}
          <label className="cf-check"><input type="checkbox" name="is_silent" defaultChecked={v.is_silent === "on"} /><span>Silent mode (no push notifications)</span></label>
          {editing && <label className="cf-check"><input type="checkbox" name="is_registration_open" defaultChecked={v.is_registration_open !== "off"} /><span>Registration open</span></label>}
          <div className="cf-field">
            <label htmlFor="meta_description">Meta Description (Social Media Link Preview)<Opt /></label>
            <textarea id="meta_description" name="meta_description" className="cf-input" rows={2} value={meta} onChange={(ev) => setMeta(ev.target.value)} placeholder="About 160 characters" aria-invalid={!!e.meta_description} />
            <div className={e.meta_description ? "one-error" : "cf-help"}>{e.meta_description ?? `${meta.length} of 160`}</div>
          </div>
          <RichTextField name="description" label="Description (Full Content)" defaultValue={v.description ?? ""} error={e.description} optional />
        </>)}

        {card("ep-after", "After the episode", "Fill this in once the episode has run. Powers the recap page and the attendee lounge.", (
          <LoungeSection defaults={{ recap: v.recap ?? "", lounge_notes: v.lounge_notes ?? "", recording_url: v.recording_url ?? "", materials: extras.materials }} errors={e} />
        ))}

        <div className="cf-foot">
          <button className="one-btn" type="submit" disabled={pending}>{pending ? "Saving…" : editing ? "Save changes" : "Create episode"}</button>
          <Link className="one-btn one-btn-ghost" href="/events">Cancel</Link>
        </div>
      </div>
    </form>
  );
}
