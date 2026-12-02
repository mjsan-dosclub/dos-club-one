import { z } from "zod";
import { pageSchema } from "./event";

// One shared schema for a tip (OSF TipsAdminPage, v2-routes.js tipFields): same limits and wording.
const optionalId = z.preprocess((v) => (v === "" || v === null || v === undefined ? null : v), z.coerce.number().int().positive().nullable());

export const tipSchema = z.object({
  text: z.string({ error: "Tip is required" }).trim().min(1, "Tip is required").max(500, "Tip can be 500 characters at most."),
  episode_id: optionalId.default(null),
  speaker_id: optionalId.default(null),
  domain: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(40).nullable()).default(null),
  is_tip_of_week: z.boolean().default(false),
  published: z.boolean().default(false),
});
export type TipInput = z.infer<typeof tipSchema>;

export const tipListSchema = pageSchema.extend({
  search: z.string().trim().max(150).optional(),
  domain: z.string().trim().max(40).optional(),
  status: z.enum(["published", "draft"]).optional(),
  week: z.enum(["yes"]).optional(),
  sort: z.enum(["created_desc", "created_asc", "text", "text_desc", "published_desc"]).optional(),
});
