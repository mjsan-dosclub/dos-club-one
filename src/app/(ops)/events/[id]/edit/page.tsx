import { notFound } from "next/navigation";
import { splitRange } from "@/lib/events/time";
import { getEventDetails, listDomainChoices, listSpeakerChoices } from "@/server/events";
import { requirePageAdmin } from "@/server/page-auth";
import { updateEventAction } from "../../actions";
import { EventForm } from "../../event-form";
import { Breadcrumb } from "@/components/admin/chrome";
import { PageHead } from "../../ui";

export const metadata = { title: { absolute: "Edit event · DOS Club One" } };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  const n = /^[1-9]\d{0,9}$/.test(id) ? Number(id) : NaN;
  const e = Number.isSafeInteger(n) && n <= 2147483647 ? await getEventDetails(n, me) : null;
  if (!e) notFound();
  if (e.archived_at) return <PageHead title={`Episode ${e.episode_number}`} sub="Archived events cannot be edited. Unarchive it from Archived events first." />;
  const [speakers, domains] = await Promise.all([listSpeakerChoices(me), listDomainChoices(me)]);
  const r = splitRange(e.event_time);
  return (
    <>
      <Breadcrumb items={[["Events", "/events"], ["Edit event"]]} />
      <EventForm
        action={updateEventAction.bind(null, e.id)}
        editing
        extras={{ speakers, domains, speakerIds: e.speaker_ids, agenda: e.agenda, materials: e.materials }}
        lockedNote={e.registration_count > 0 ? "Students have registered, so the episode number and Zoom meeting are fixed." : undefined}
        defaults={{
          episode_number: String(e.episode_number ?? ""), title: e.title ?? "", certificate_title: e.certificate_title ?? "", event_mode: e.event_mode ?? "Online", zoom_meeting_id: e.zoom_meeting_id ?? "",
          event_date: e.event_date, startTime: r?.start ?? "", endTime: r?.end ?? "", presenter_name: e.presenter_name ?? "", presenter_designation: e.presenter_designation ?? "",
          presenter_photo_url: e.presenter_photo_url ?? "", cover_photo_url: e.cover_photo_url ?? "", past_cover_photo_url: e.past_cover_photo_url ?? "",
          meta_description: e.meta_description ?? "", domain: e.domain ?? "", short_blurb: e.short_blurb ?? "", recap: e.recap ?? "", lounge_notes: e.lounge_notes ?? "", recording_url: e.recording_url ?? "", description: e.description ?? "", is_test: e.is_test ? "on" : "off", is_silent: e.is_silent ? "on" : "off",
          is_registration_open: e.is_registration_open === false ? "off" : "on",
        }}
      />
    </>
  );
}
