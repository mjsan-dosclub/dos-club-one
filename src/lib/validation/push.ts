import { z } from "zod";
import { validDay } from "@/lib/events/time";
import { pageSchema } from "./event";

// Push notifications (OSF /api/admin/push/send). Title and body are required; the link is optional and defaults to the website home.
export const pushSchema = z.object({
  title: z.string({ error: "Title and message are required." }).trim().min(1, "Title and message are required.").max(255, "Title can be 255 characters at most."),
  body: z.string({ error: "Title and message are required." }).trim().min(1, "Title and message are required.").max(1000, "Message can be 1,000 characters at most."),
  url: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(500, "Link can be 500 characters at most.")
    .regex(/^(\/[^\s]*|https:\/\/[^\s]+)$/, "Use a page path such as /register/episode-12 or a link starting with https://").optional()),
});

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.").refine(validDay, "Choose a valid date.");

export const pushHistorySchema = pageSchema.extend({
  search: z.string().trim().max(150).optional(),
  type: z.enum(["Manual", "Automated"], { error: "Invalid type filter." }).optional(),
  from: date.optional(),
  to: date.optional(),
  sort: z.enum(["newest", "oldest", "title", "title_desc", "type", "type_desc"], { error: "Invalid sort." }).default("newest"),
});
