import { PHOTO_MAX_CHARS, PHOTO_MESSAGE, isStoredPhoto } from "@/lib/media";
import { z } from "zod";
import { pageSchema } from "./event";

// One shared schema for a speaker (OSF v2-routes.js speakerFields, SpeakersAdminPage): same limits and wording.
const optionalText = (max: number, label: string) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max, `${label} can be ${max} characters at most.`).nullable()).default(null);

export const speakerSchema = z.object({
  name: z.string({ error: "Name is required" }).trim().min(1, "Name is required").max(120, "Name can be 120 characters at most."),
  honorific: optionalText(20, "Honorific"),
  designation: optionalText(160, "Designation"),
  company: optionalText(160, "Company"),
  bio: optionalText(1200, "Bio"),
  linkedin_url: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(300, "LinkedIn URL can be 300 characters at most.")
    .regex(/^https:\/\/([a-z]+\.)?linkedin\.com\//, "LinkedIn URL must start with https://www.linkedin.com/.").nullable()).default(null),
  // undefined = keep the stored picture; "" or null = remove it; otherwise the https address returned by the upload.
  photo_url: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(PHOTO_MAX_CHARS).refine(isStoredPhoto, PHOTO_MESSAGE).nullable().optional()),
  domains: z.array(z.string().trim().min(1).max(40)).max(40).default([]),
  is_published: z.boolean().default(true),
});
export type SpeakerInput = z.infer<typeof speakerSchema>;

export const speakerListSchema = pageSchema.extend({
  search: z.string().trim().max(150).optional(),
  domain: z.string().trim().max(40).optional(),
  status: z.enum(["shown", "hidden"]).optional(),
  featured: z.enum(["yes"]).optional(),
  sort: z.enum(["name", "name_desc", "updated_desc", "updated_asc"]).optional(),
});
