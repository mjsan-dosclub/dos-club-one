import { clock12 } from "@/lib/events/time";

// Turns the posted event form into the input the shared schema checks. Kept apart from the server actions so a test can prove that
// every field the schema knows is picked up from the form (a field left out here shows up as "required" even when the person typed it).
export const EVENT_TEXT_FIELDS = [
  "episode_number", "title", "certificate_title", "event_mode", "zoom_meeting_id", "event_date", "startTime", "endTime", "presenter_name", "presenter_designation",
  "meta_description", "description", "domain", "short_blurb", "recap", "lounge_notes", "recording_url",
] as const;
export const EVENT_PICTURE_FIELDS = ["presenter_photo_url", "cover_photo_url", "past_cover_photo_url"] as const;

export function eventInputFromForm(fd: FormData, isEdit: boolean) {
  const values = Object.fromEntries(EVENT_TEXT_FIELDS.map((k) => [k, String(fd.get(k) ?? "")]));
  const json = (k: string): unknown => { const t = fd.get(k); if (typeof t !== "string") return undefined; try { return JSON.parse(t); } catch { return undefined; } };
  const a = clock12(values.startTime!);
  const b = clock12(values.endTime!);
  return {
    values,
    input: {
      ...values, event_time: a && b ? `${a} - ${b}` : "",
      // Pictures are sent only when changed (the form omits them otherwise), so an old picture stays.
      ...Object.fromEntries(EVENT_PICTURE_FIELDS.filter((k) => fd.has(k)).map((k) => [k, String(fd.get(k) ?? "")])),
      speaker_ids: json("speaker_ids"), agenda: json("agenda") ?? [], materials: json("materials") ?? [],
      is_test: fd.get("is_test") === "on", is_silent: fd.get("is_silent") === "on", is_registration_open: isEdit ? fd.get("is_registration_open") === "on" : true,
    },
  };
}
