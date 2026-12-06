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
});
export type JoiningInput = z.infer<typeof joiningSchema>;
