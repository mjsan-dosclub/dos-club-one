import { z } from "zod";

/** A browser push subscription as the browser gives it (DC-076). The endpoint must be a secure address; keys are base64url text. */
export const memberPushSchema = z.object({
  endpoint: z.string().trim().url("Invalid endpoint").startsWith("https://", "Invalid endpoint").max(2000),
  p256dh: z.string().trim().min(10).max(300).regex(/^[A-Za-z0-9_-]+={0,2}$/, "Invalid key"),
  auth: z.string().trim().min(8).max(100).regex(/^[A-Za-z0-9_-]+={0,2}$/, "Invalid key"),
});
