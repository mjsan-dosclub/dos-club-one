import { z } from "zod";
import { parseMeetingId, validSchedule } from "@/lib/events/time";
import { cleanRichText } from "@/lib/rich-text";

// One shared schema for the event form (OSF AdminEpisodeForm). Field names are OSF's, on purpose (DC-033).
// Text caps follow the OSF columns (title, presenter varchar(255)). Meta description is plain text; Description is rich text (DC-037).
const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable().optional());
const optionalUrl = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z.string().trim().max(2000).refine((u) => /^https:\/\//i.test(u), "Use a link starting with https://").nullable().optional(),
);

export const EVENT_MODES = ["Online", "Offline", "Hybrid"] as const;

export const eventSchema = z
  .object({
    episode_number: z.coerce.number({ message: "Episode Number is required" }).int("Episode Number must be a whole number").min(1, "Episode Number is required").max(2147483647),
    title: text(255).min(1, "Title is required"),
    event_mode: z.enum(EVENT_MODES).default("Online"),
    zoom_meeting_id: z.preprocess((v) => (v === null ? "" : v), z.union([z.string(), z.undefined()])).transform((v, ctx) => {
      try {
        return parseMeetingId(v);
      } catch (e) {
        ctx.addIssue({ code: "custom", message: (e as Error).message });
        return z.NEVER;
      }
    }),
    event_date: z.string().trim().min(1, "Event Date is required"),
    event_time: z.string().trim().min(1, "Start Time and End Time are required").max(50),
    presenter_name: text(255).min(1, "Presenter Name is required"),
    presenter_designation: optionalText(255),
    presenter_photo_url: optionalUrl,
    cover_photo_url: optionalUrl,
    past_cover_photo_url: optionalUrl,
    is_test: z.boolean().default(false),
    is_silent: z.boolean().default(false),
    is_registration_open: z.boolean().default(true),
    meta_description: optionalText(500),
    // Rich text (DC-040): cleaned before it is kept. The bound is generous because old OSF descriptions can hold inline images; image upload replaces that.
    description: z.preprocess((v) => (typeof v === "string" ? v : null), z.string().max(400000, "Description is too long.").nullable()).transform((v) => cleanRichText(v)),
  })
  .superRefine((v, ctx) => {
    if (!validSchedule({ event_date: v.event_date, event_time: v.event_time })) {
      ctx.addIssue({ code: "custom", path: ["event_date"], message: "Use a valid event date and a same-day time range with end time after start time (IST)." });
    }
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
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  sort: z.enum(["newest", "oldest", "name", "name_desc", "college", "college_desc"]).optional(),
});
