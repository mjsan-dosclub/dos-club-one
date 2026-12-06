import { z } from "zod";
import { cleanText, normalizeEmail } from "@/lib/normalize";

/** The report OSF sends after Razorpay confirms an individual's joining payment (DC-210, DC-211). One shared schema; `receiptNo` and `whatsapp` are not part of it. */
export const joiningSchema = z.object({
  paymentRef: z.string().trim().min(1).max(100), // the Razorpay payment id; one member per payment
  name: z.preprocess(cleanText, z.string().min(2).max(100)),
  email: z.preprocess(normalizeEmail, z.email()),
  status: z.enum(["YEAR_1", "YEAR_2", "YEAR_3", "YEAR_4", "PASSED_OUT"]),
  amountRupees: z.number().positive().max(1_000_000),
  paidOn: z.iso.date(),
  // The year and tier OSF priced (DC-213): optional so OSF can start sending them before One reads them. A 4 digit year as a number or as text.
  passOutYear: z.preprocess((v) => (typeof v === "string" && /^\d{4}$/.test(v) ? Number(v) : v), z.number().int().min(1900).max(2200)).optional(),
  tier: z.enum(["STUDYING", "UNDER_1Y", "OVER_1Y"]).optional(),
});
export type JoiningInput = z.infer<typeof joiningSchema>;
