import { z } from "zod";

export const appleSignInSchema = z.object({
  identityToken: z.string().min(1).max(8000),
  challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  invite: z.string().max(200).optional(),
});
