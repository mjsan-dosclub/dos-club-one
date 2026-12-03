import { PHOTO_MAX_CHARS, PHOTO_MESSAGE, isStoredPhoto } from "@/lib/media";
import { z } from "zod";
import { parseMeetingId, validSchedule } from "@/lib/events/time";
import { cleanRichText } from "@/lib/rich-text";

// One shared schema for the event form (OSF AdminEpisodeForm). Field names are OSF's, on purpose (DC-033).
// Text caps follow the OSF columns (title, presenter varchar(255)). Meta description is plain text; Description is rich text (DC-037).
const text = (max: number, message?: string, required?: string) => z.string(required ? { message: required } : undefined).trim().max(max, message);
const optionalText = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable().optional());
const optionalUrl = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z.string().trim().max(PHOTO_MAX_CHARS).refine(isStoredPhoto, PHOTO_MESSAGE).nullable().optional(),
);

export const EVENT_MODES = ["Online", "Offline", "Hybrid"] as const;

export const eventSchema = z
  .object({
    episode_number: z.coerce.number({ message: "Episode Number is required" }).int("Episode Number must be a whole number").min(1, "Episode Number is required").max(2147483647),
    title: text(255, undefined, "Title is required").min(1, "Title is required"),
    // Printed on the certificate (scenarios doc J05): required, 60 characters at most, separate from the event title.
    certificate_title: text(60, "Certificate title must be 60 characters or fewer.", "Certificate title is required").min(1, "Certificate title is required"),
    event_mode: z.enum(EVENT_MODES).default("Online"),
    zoom_meeting_id: z.preprocess((v) => (v === null ? "" : v), z.union([z.string(), z.undefined()])).transform((v, ctx) => {
      try {
        return parseMeetingId(v);
      } catch (e) {
        ctx.addIssue({ code: "custom", message: (e as Error).message });
        return z.NEVER;
      }
    }),
    event_date: z.string({ message: "Event Date is required" }).trim().min(1, "Event Date is required"),
    event_time: z.string({ message: "Start Time and End Time are required" }).trim().min(1, "Start Time and End Time are required").max(50),
    presenter_name: text(255).default(""),
    presenter_designation: optionalText(255),
    presenter_photo_url: optionalUrl,
    cover_photo_url: optionalUrl,
    past_cover_photo_url: optionalUrl,
    is_test: z.boolean().default(false),
    is_silent: z.boolean().default(false),
    is_registration_open: z.boolean().default(true),
    meta_description: optionalText(500),
    // Speakers and website details (OSF EpisodeSpeakersFields). speaker_ids left out means "leave the list as it is".
    speaker_ids: z.array(z.number().int().positive()).max(8, "Choose up to 8 different speakers.").refine((a) => new Set(a).size === a.length, "Choose up to 8 different speakers.").optional(),
    domain: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(40).nullable().optional()),
    short_blurb: optionalText(200),
    agenda: z.array(z.string()).default([]).transform((a) => a.map((x) => x.trim()).filter(Boolean)).pipe(z.array(z.string().max(200, "Each point must be 200 characters or fewer.")).max(12, "Agenda must be up to 12 items of 200 characters or fewer.")),
    // After the episode (OSF EpisodeLoungeFields).
    recap: optionalText(4000),
    lounge_notes: optionalText(20000),
    recording_url: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(500).refine((u) => /^https:\/\/\S+$/.test(u), "Recording link must be an https:// link.").nullable().optional()),
    materials: z.array(z.object({ title: z.string().trim().max(120, "Material title must be 120 characters or fewer."), url: z.string().trim().max(500) })).default([]).transform((a) => a.filter((m) => m.title || m.url)).pipe(
      z.array(z.object({ title: z.string().min(1, "Every material needs a title."), url: z.string().min(1, "Every material needs a link.").refine((u) => /^https:\/\/\S+$/.test(u), "Material links must be https:// links.") })).max(20, "Add up to 20 materials."),
    ),
    // Rich text (DC-040): cleaned before it is kept. The bound is generous because old OSF descriptions can hold inline images; image upload replaces that.
    description: z.preprocess((v) => (typeof v === "string" ? v : null), z.string().max(400000, "Description is too long.").nullable()).transform((v) => cleanRichText(v)),
  })
  .superRefine((v, ctx) => {
    if (!validSchedule({ event_date: v.event_date, event_time: v.event_time })) {
      ctx.addIssue({ code: "custom", path: ["event_date"], message: "Use a valid event date and a same-day time range with end time after start time (IST)." });
    }
    if (!v.presenter_name && !(v.speaker_ids && v.speaker_ids.length)) ctx.addIssue({ code: "custom", path: ["presenter_name"], message: "Presenter Name is required" });
    if (v.zoom_meeting_id && v.event_mode === "Offline") ctx.addIssue({ code: "custom", path: ["zoom_meeting_id"], message: "Zoom meetings can only be linked to online episodes." });
  });

export type EventInput = z.infer<typeof eventSchema>;

/** Page and filter inputs for the lists (OSF table-query.js): page size 1 to 50, default 10. */
export const pageSchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  page_size: z.coerce.number().int().min(1).max(50).default(10),
});

export const eventListSchema = pageSchema.extend({
  period: z.enum(["upcoming", "past"]),
  search: z.string().trim().max(150).optional(),
  mode: z.enum(EVENT_MODES).optional(),
  type: z.enum(["test", "real"]).optional(),
  archive: z.enum(["archived", "unarchived"]).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  sort: z.enum(["date_desc", "date_asc", "number_desc", "number_asc", "title", "title_desc", "registrations_desc", "registrations_asc"]).optional(),
});

export const rosterSchema = pageSchema.extend({
  search: z.string().trim().max(150).optional(),
  college: z.string().trim().max(150).optional(),
  department: z.string().trim().max(150).optional(),
  member: z.enum(["Yes", "No"]).optional(),
  year: z.enum(["1", "2", "3", "4", "5", "6", "Passed Out"]).optional(),
  whatsapp: z.enum(["opted_in", "declined", "not_recorded", "withdrawn"]).optional(),
  zoom: z.enum(["zoom_managed", "pending", "rate_limited", "failed", "not_sent"]).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  sort: z.enum(["newest", "oldest", "name", "name_desc", "college", "college_desc"]).optional(),
});
