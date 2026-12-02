import { describe, it, expect } from "vitest";
import { eventInputFromForm } from "../../src/app/(ops)/events/form-data";
import { eventSchema } from "../../src/lib/validation/event";

// A field the form shows but the mapper forgets looks "required" to the person who typed it (this happened with the certificate title).
describe("event form mapping (DC-049)", () => {
  const fd = () => {
    const f = new FormData();
    const set = (k: string, v: string) => f.set(k, v);
    Object.entries({ episode_number: "21", title: "Docs as Code", certificate_title: "Docs as Code", event_mode: "Online", zoom_meeting_id: "12345678901", event_date: "2026-12-04", startTime: "19:00", endTime: "20:00",
      presenter_name: "Meena", presenter_designation: "Lead", meta_description: "m", description: "<p>d</p>", domain: "", short_blurb: "b", recap: "r", lounge_notes: "n", recording_url: "", presenter_photo_url: "https://x.test/p.webp", cover_photo_url: "https://x.test/c.webp" }).forEach(([k, v]) => set(k, v));
    set("speaker_ids", "[1,2]"); set("agenda", '["a","b"]'); set("materials", '[{"title":"T","url":"https://x.test"}]'); set("is_silent", "on"); set("is_registration_open", "on");
    return f;
  };
  it("UIX08 every field the schema knows is read from the posted form", () => {
    const { input } = eventInputFromForm(fd(), true);
    const missing = Object.keys(eventSchema.shape).filter((k) => !(k in input) && k !== "past_cover_photo_url"); // the old past banner is not asked for any more
    expect(missing).toEqual([]);
    expect(input).toMatchObject({ certificate_title: "Docs as Code", event_time: "7:00 PM - 8:00 PM", speaker_ids: [1, 2], agenda: ["a", "b"], is_silent: true, is_test: false, is_registration_open: true });
    expect(eventSchema.safeParse(input).success).toBe(true);
  });
  it("UIX09 a form without the certificate title says so in words, not in code; pictures not sent stay unsent", () => {
    const f = fd();
    f.delete("certificate_title"); f.delete("cover_photo_url"); f.delete("presenter_photo_url");
    const { input } = eventInputFromForm(f, false);
    expect("cover_photo_url" in input).toBe(false);
    const r = eventSchema.safeParse(input);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.message)).toContain("Certificate title is required");
  });
});
