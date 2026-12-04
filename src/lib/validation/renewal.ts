import { z } from "zod";

// Master's claim (DC-161, DC-162): a degree level and one student ID card, JPG only, up to 2 MB.
// TODO(QUESTION) OQ-177: the degree level list is not drawn beyond `Master's`; the two options mirror the checkbox words.
export const DEGREE_LEVELS = ["Master's", "Another degree"] as const;
export const claimSchema = z.object({ degreeLevel: z.enum(DEGREE_LEVELS, { message: "Select your degree level" }) });

export const ID_CARD_MAX_BYTES = 2 * 1024 * 1024;

/** Extension, MIME type, size and the first bytes must all say JPG (CLAUDE.md section 6). Returns the message to show, or null when fine. */
export function idCardProblem(i: { name: string; mime: string; bytes: Uint8Array }): string | null {
  if (i.bytes.length === 0) return "Choose your student ID card.";
  if (i.bytes.length > ID_CARD_MAX_BYTES) return "The ID card is larger than 2 MB. Send a smaller JPG.";
  if (!/\.jpe?g$/i.test(i.name) || i.mime !== "image/jpeg") return "The ID card must be a JPG.";
  const b = i.bytes;
  if (!(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) return "The ID card must be a JPG.";
  return null;
}

// Super Admin's decision on a claim (board 100). The reason is shown to the student.
// TODO(QUESTION) OQ-180: the board gives no length limit for the reason; 500 characters is used.
export const REASON_MAX = 500;
export const claimDecisionSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("APPROVE") }),
  z.object({ decision: z.literal("NOT_APPROVE"), reason: z.string().trim().min(1, "Write the reason the student will see").max(REASON_MAX, `The reason can be up to ${REASON_MAX} characters`) }),
]);
export const reviewListSchema = z.object({
  status: z.enum(["pending", "approved", "rejected", "all"]).default("pending"),
  search: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(20).max(200).default(20),
});

// Billing settings (board 101, DC-197). Prices are whole rupees; commas typed by the admin are ignored.
const rupees = (label: string) =>
  z.preprocess((v) => (typeof v === "string" ? v.replace(/[,\s]/g, "") || undefined : v), z.coerce.number({ message: `${label} is missing` }).int(`${label} must be a whole number`).min(1, `${label} must be more than 0`).max(1_000_000, `${label} is too large`));
const percent = (label: string) => z.preprocess((v) => (typeof v === "string" ? v.trim() || undefined : v), z.coerce.number({ message: `${label} is missing` }).min(0, `${label} cannot be below 0`).max(100, `${label} cannot be above 100`).refine((n) => Math.round(n * 100) / 100 === n, `${label} can have up to 2 decimals`));
const gstin = z.string().trim().toUpperCase().regex(/^[0-9A-Z]{15}$/, "GSTIN must be 15 letters and numbers");
export const billingSettingsSchema = z.object({
  studyingPrice: rupees("Studying price"),
  passedUnderOnePrice: rupees("Passed out under 1 year price"),
  passedOverOnePrice: rupees("Passed out over 1 year price"),
  corporatePrice: rupees("Corporate price"),
  gatewayEnabled: z.boolean(),
  gatewayPercent: percent("Gateway charge"),
  gstEnabled: z.boolean(),
  gstin: z.union([z.literal(""), gstin]).transform((v) => v || null),
  gstRate: z.union([z.literal(""), percent("GST rate")]).transform((v) => (v === "" ? null : v)),
  legalName: z.string().trim().min(1, "Legal name is missing").max(200),
  address: z.string().trim().min(1, "Address is missing").max(500),
  receiptGstin: z.union([z.literal(""), gstin]).transform((v) => v || null),
  contactEmail: z.string().trim().min(1, "Contact email is missing").max(200).email("Contact email is not valid"),
}).superRefine((v, ctx) => {
  if (v.gstEnabled && !v.gstin) ctx.addIssue({ code: "custom", message: "GSTIN is needed when GST is on", path: ["gstin"] });
  if (v.gstEnabled && v.gstRate === null) ctx.addIssue({ code: "custom", message: "GST rate is needed when GST is on", path: ["gstRate"] });
});
export type BillingSettingsInput = z.output<typeof billingSettingsSchema>;
