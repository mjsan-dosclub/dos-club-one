import { z } from "zod";
import { cleanText, normalizeEmail } from "@/lib/normalize";

const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a date")
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "Enter a real date");

const optionalEmail = z.preprocess((v) => (normalizeEmail(v) === "" ? undefined : normalizeEmail(v)), z.email({ error: "Enter a valid email" }).optional());
const optionalWebsite = z.preprocess(
  (v) => (cleanText(v) === "" ? undefined : cleanText(v)),
  z
    .string()
    .max(300)
    .refine((s) => {
      try {
        const u = new URL(s);
        return u.protocol === "http:" || u.protocol === "https:";
      } catch {
        return false;
      }
    }, "Enter a web address starting with http:// or https://")
    .optional(),
);

/** One shared schema for the Create chapter form (canvas 40). Seats and the date arrive as text from the form. */
export const createChapterSchema = z.object({
  collegeName: z.preprocess(cleanText, z.string().min(2, "College name is required").max(200)),
  website: optionalWebsite,
  seats: z.coerce.number({ error: "Enter the number of seats" }).int("Seats must be a whole number").min(1, "At least 1 seat").max(100000, "Too many seats"),
  startsOn: calendarDate,
  adminName: z.preprocess(cleanText, z.string().min(2, "College admin name is required").max(100)),
  adminEmail: z.preprocess(normalizeEmail, z.email({ error: "Enter a valid email" })),
  extraEmail: optionalEmail,
  paymentRef: z.preprocess(cleanText, z.string().min(1, "Payment reference is required").max(200)),
  complimentary: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()),
});

export type CreateChapterInput = z.input<typeof createChapterSchema>;

/** Edit chapter (DC-025): the safe set. The college admin's email, the kind and the dates of a started chapter are not editable. */
export const updateChapterSchema = createChapterSchema.pick({ collegeName: true, website: true, seats: true, startsOn: true, adminName: true, extraEmail: true, paymentRef: true, complimentary: true }).extend({ adminEmail: createChapterSchema.shape.adminEmail.optional() });

/** The DOS Club (common) chapter: only its notification address can change (DC-146). */
export const updateCommonChapterSchema = createChapterSchema.pick({ extraEmail: true });
