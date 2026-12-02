import { z } from "zod";

// DC-065, DC-066: 1st to 4th year. "Passed out" is for B2C (common chapter, no college chapter) only.
export const YEAR_OPTIONS = ["1st year", "2nd year", "3rd year", "4th year", "Passed out"] as const;
export const COLLEGE_YEAR_OPTIONS = YEAR_OPTIONS.filter((y) => y !== "Passed out");
/** The year list a member may pick: college chapter students are studying, so no Passed out. Everyone else is B2C. */
export const yearOptionsFor = (chapterKind: string | null | undefined): readonly string[] => (chapterKind === "COLLEGE" ? COLLEGE_YEAR_OPTIONS : YEAR_OPTIONS);

const startYear = z.number({ message: "Enter the year you started your course" }).int().min(2000, "Enter a 4-digit year").max(2100, "Enter a 4-digit year");
const endYear = z.number({ message: "Enter your passing-out year" }).int().min(2000, "Enter a 4-digit year").max(2100, "Enter a 4-digit year");
const endAfterStart = (v: { courseStartYear: number; passOutYear: number }) => v.passOutYear >= v.courseStartYear;
const endAfterStartMsg = { path: ["passOutYear"], message: "Passing-out year cannot be before the start year" };

/** The two years every student must give (DC-069, DC-070). Sanity bounds are provisional (OQ-49). */
export const profileYearsSchema = z.object({ courseStartYear: startYear, passOutYear: endYear }).refine(endAfterStart, endAfterStartMsg);

/** True once the student has registered and given both years: the gate for every student page. */
export const profileComplete = (m: { registeredAt: Date | null; courseStartYear: number | null; passOutYear: number | null }) => !!m.registeredAt && m.courseStartYear != null && m.passOutYear != null;

/** One shared schema for the first-time registration form (canvas 02-FirstTime). Email is not here: it comes from the sign-in account. */
export const registrationSchema = z.object({
  fullName: z.string().trim().min(1, "Enter your full name").max(120),
  mobile: z.string().regex(/^\d{10}$/, "Enter a 10-digit mobile number"),
  yearOfStudy: z.enum(YEAR_OPTIONS, { message: "Select your year" }),
  courseStartYear: startYear,
  passOutYear: endYear,
  college: z.string().trim().min(1, "Enter your college").max(200),
  whatsappOptIn: z.boolean().default(false),
  consent: z.literal(true, { message: "Please confirm to continue" }),
}).refine(endAfterStart, endAfterStartMsg);

export type RegistrationInput = z.input<typeof registrationSchema>;
