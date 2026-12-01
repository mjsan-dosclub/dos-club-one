import { z } from "zod";
import { cleanText, normalizeEmail } from "@/lib/normalize";

/** One shared schema for adding a student (canvas 20). The email is matched later by its normalised form. */
export const addStudentSchema = z.object({
  name: z.preprocess(cleanText, z.string().min(2, "Enter the student's name").max(100)),
  email: z.preprocess(normalizeEmail, z.email({ error: "Enter a valid email" })),
});

export const newEmailSchema = z.object({ email: z.preprocess(normalizeEmail, z.email({ error: "Enter a valid email" })) });
