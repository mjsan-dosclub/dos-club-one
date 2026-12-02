import { z } from "zod";

// OQ-10 closed (owner, DC-065): 1st to 4th year, or passed out. There is no 5th year.
export const YEAR_OPTIONS = ["1st year", "2nd year", "3rd year", "4th year", "Passed out"] as const;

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
