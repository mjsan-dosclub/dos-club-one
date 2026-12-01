import { z } from "zod";

// TODO(QUESTION) OQ-10: the canvas shows a "Select year" dropdown without its options. Provisional list.
export const YEAR_OPTIONS = ["1st year", "2nd year", "3rd year", "4th year", "5th year or above"] as const;

/** One shared schema for the first-time registration form (canvas 02-FirstTime). Email is not here: it comes from the sign-in account. */
export const registrationSchema = z.object({
  fullName: z.string().trim().min(1, "Enter your full name").max(120),
  mobile: z.string().regex(/^\d{10}$/, "Enter a 10-digit mobile number"),
  yearOfStudy: z.enum(YEAR_OPTIONS, { message: "Select your year" }),
  college: z.string().trim().min(1, "Enter your college").max(200),
  whatsappOptIn: z.boolean().default(false),
  consent: z.literal(true, { message: "Please confirm to continue" }),
});

export type RegistrationInput = z.input<typeof registrationSchema>;
