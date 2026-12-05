import { z } from "zod";

// Super Admin actions on a college chapter's renewal (board 98, DC-201). Dates are calendar dates (India) written YYYY-MM-DD.
export const REASON_MAX = 300;
const date = (label: string) => z.string({ message: `${label} is missing` }).regex(/^\d{4}-\d{2}-\d{2}$/, `${label} is not a valid date`).refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v, `${label} is not a valid date`);
const whole = (label: string, min: number, max: number) =>
  z.preprocess((v) => (typeof v === "string" ? v.replace(/[,\s]/g, "") || undefined : v), z.coerce.number({ message: `${label} is missing` }).int(`${label} must be a whole number`).min(min, `${label} must be at least ${min}`).max(max, `${label} is too large`));
const reason = (label = "Reason") => z.string({ message: `${label} is missing` }).trim().min(1, `${label} is missing`).max(REASON_MAX, `${label} can be up to ${REASON_MAX} characters`);

export const recordRenewalSchema = z.object({
  termStart: date("New term start"),
  seats: whole("Seats", 1, 100_000),
  amountReceived: whole("Amount received", 0, 100_000_000),
  paidOn: date("Payment date"),
  reference: z.string({ message: "Payment reference is missing" }).trim().min(1, "Payment reference is missing").max(100),
  note: z.string().trim().max(REASON_MAX, `Note can be up to ${REASON_MAX} characters`).optional().transform((v) => v || null),
});
export const extendTermSchema = z.object({ newEnd: date("New end date"), reason: reason() });
export const allowAccessSchema = z.object({ until: date("Access until"), reason: reason() });
export const suspendSchema = z.object({ reason: reason() });
export const renewalListSchema = z.object({
  status: z.enum(["soon", "grace", "expired", "suspended", "exception", "all"]).default("soon"),
  search: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(20).max(200).default(20),
});
