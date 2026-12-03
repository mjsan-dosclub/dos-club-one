import { PHOTO_MAX_CHARS, isStoredPhoto } from "@/lib/media";
import { z } from "zod";
import { validDay } from "@/lib/events/time";

// Hackathon events (canvas 61b, 62, DC-095). The form fields are the canvas fields, nothing more.
export const FORMATS = { ONLINE: "Online", IN_PERSON: "In person", HYBRID: "Hybrid" } as const;
export const REG_STATUSES = { OPEN: "Open", UPCOMING: "Upcoming", CLOSED: "Closed", ENDED: "Ended" } as const;
export const SOURCES = { MANUAL: "Manual", BULK: "Bulk upload" } as const;
export const STATES = { NEEDS_REVIEW: "Needs review", APPROVED: "Approved", HIDDEN: "Hidden" } as const;

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const opt = (max: number) => z.preprocess(blank, z.string().trim().max(max).optional());
const day = (label: string) => z.string({ error: `${label}: choose a date.` }).regex(/^\d{4}-\d{2}-\d{2}$/, `${label}: choose a date.`).refine(validDay, `${label}: choose a valid date.`);
const optDay = (label: string) => z.preprocess(blank, day(label).optional());
const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const url = (label: string) => z.string({ error: `${label} is required.` }).trim().min(1, `${label} is required.`).max(1000).regex(/^https:\/\/[^\s]+$/, `${label} must start with https://`);

const reward = z.object({ kind: z.enum(["CASH", "NON_CASH"]), label: z.string().trim().min(1, "Give each reward a name.").max(120), details: opt(300) });

export const hackathonSchema = z.object({
  title: z.string({ error: "Title is required." }).trim().min(1, "Title is required.").max(200),
  organizer: z.string({ error: "Organizer is required." }).trim().min(1, "Organizer is required.").max(200),
  officialUrl: url("Official URL"),
  bannerUrl: z.preprocess(blank, z.string().trim().max(PHOTO_MAX_CHARS).refine(isStoredPhoto, "Banner image: use the upload, or a link starting with https://").optional()),
  description: opt(2000),
  format: z.enum(["ONLINE", "IN_PERSON", "HYBRID"], { error: "Choose the format." }),
  regStatus: z.enum(["OPEN", "UPCOMING", "CLOSED", "ENDED"], { error: "Choose the registration status." }),
  city: opt(100),
  country: opt(100),
  startsOn: day("Starts"),
  endsOn: day("Ends"),
  regDeadline: optDay("Registration deadline"),
  prizeKind: z.enum(["AMOUNT", "NOT_ANNOUNCED", "NONE"], { error: "Choose the cash prize." }).default("NOT_ANNOUNCED"),
  currency: z.preprocess(blank, z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Currency is a 3-letter code such as INR or USD.").optional()),
  prizeValue: z.preprocess(blank, z.coerce.number({ error: "Prize value must be a number." }).positive("Prize value must be more than 0.").max(1e11).optional()),
  goodies: checkbox,
  rewards: z.array(reward).max(20, "At most 20 rewards.").default([]),
}).superRefine((v, ctx) => {
  if (v.endsOn < v.startsOn) ctx.addIssue({ code: "custom", path: ["endsOn"], message: "Ends cannot be before Starts." });
  if (v.regDeadline && v.regDeadline > v.endsOn) ctx.addIssue({ code: "custom", path: ["regDeadline"], message: "Registration deadline cannot be after the event ends." });
  if (v.prizeKind === "AMOUNT" && (v.prizeValue === undefined || !v.currency)) ctx.addIssue({ code: "custom", path: ["prizeValue"], message: "Enter the currency and prize value, or choose another cash prize option." });
  if (v.prizeKind !== "AMOUNT" && (v.prizeValue !== undefined || v.currency)) ctx.addIssue({ code: "custom", path: ["prizeValue"], message: "Enter a prize amount only when the organizer has announced it." });
});
export type HackathonInput = z.output<typeof hackathonSchema>;

export const hackathonListSchema = z.object({
  tab: z.enum(["approved", "review", "hidden"]).default("approved"),
  search: z.string().trim().max(150).optional(),
  status: z.enum(["OPEN", "UPCOMING", "CLOSED", "ENDED"]).optional(),
  source: z.enum(["MANUAL", "BULK"]).optional(),
  format: z.enum(["ONLINE", "IN_PERSON", "HYBRID"]).optional(),
  sort: z.enum(["newest", "oldest", "title", "title_desc"]).default("newest"),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  page_size: z.coerce.number().int().refine((n) => [10, 25, 50].includes(n)).default(25),
});
