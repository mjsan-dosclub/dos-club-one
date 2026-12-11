import { z } from "zod";
import { todayInIndia } from "@/lib/chapter";

// DC-065, DC-066: 1st to 4th year. "Passed out" is for B2C (common chapter, no college chapter) only.
export const YEAR_OPTIONS = ["1st year", "2nd year", "3rd year", "4th year", "Passed out"] as const;
export const COLLEGE_YEAR_OPTIONS = YEAR_OPTIONS.filter((y) => y !== "Passed out");
/** The year list a member may pick: college chapter students are studying, so no Passed out. Everyone else is B2C. */
export const yearOptionsFor = (chapterKind: string | null | undefined): readonly string[] => (chapterKind === "COLLEGE" ? COLLEGE_YEAR_OPTIONS : YEAR_OPTIONS);

/** Years a student may give: five years back to five years ahead of today (owner, DC-071), counted on the India date (DC-218). Moves forward every year. */
export const indiaYear = (now = new Date()) => Number(todayInIndia(now).slice(0, 4));
export const yearWindow = (now = new Date()) => ({ min: indiaYear(now) - 5, max: indiaYear(now) + 5 });
const masterId = z.string().trim().min(1, "Select one").max(64);
const startYear = z.number({ message: "Enter the year you started your course" }).int("Enter a 4-digit year");
const endYear = z.number({ message: "Enter your passing-out year" }).int("Enter a 4-digit year");
const yearChecks = (v: { courseStartYear: number; passOutYear: number }, ctx: z.RefinementCtx) => {
  if (v.passOutYear <= v.courseStartYear) ctx.addIssue({ code: "custom", path: ["courseStartYear"], message: "Start year must be before the passing-out year" });
};

/**
 * The year limits (DC-071, DC-218). Someone still studying gives both years inside the five-year window. Someone who has passed out has no earliest year
 * (a working person may have finished long ago): both must be 4-digit years, not later than this year, and the start not after the passing year.
 * Returns an error per field, empty when fine. A passing-out year already stored for the member is final and is checked by the caller, not here.
 */
export function checkYears(v: { courseStartYear: number; passOutYear: number }, passedOut: boolean, now = new Date()): Record<string, string> {
  const errors: Record<string, string> = {};
  const year = indiaYear(now);
  const four = (n: number) => n >= 1000 && n <= 9999;
  if (passedOut) {
    if (!four(v.courseStartYear) || v.courseStartYear > year) errors.courseStartYear = !four(v.courseStartYear) ? "Enter a 4-digit year" : `Enter a year not later than ${year}`;
    if (!four(v.passOutYear) || v.passOutYear > year) errors.passOutYear = !four(v.passOutYear) ? "Enter a 4-digit year" : `Enter a year not later than ${year}`;
  } else {
    const { min, max } = yearWindow(now);
    if (v.courseStartYear < min || v.courseStartYear > max) errors.courseStartYear = `Enter a year between ${min} and ${max}`;
    if (v.passOutYear < min || v.passOutYear > max) errors.passOutYear = `Enter a year between ${min} and ${max}`;
  }
  if (!errors.passOutYear && !errors.courseStartYear && v.passOutYear <= v.courseStartYear) errors.courseStartYear = "Start year must be before the passing-out year";
  return errors;
}

/** The mandatory profile: two years (DC-069, DC-070, DC-071) and degree and department from the masters (DC-072). */
export const profileYearsSchema = z.object({ courseStartYear: startYear, passOutYear: endYear, degreeId: masterId, departmentId: masterId, mobile: z.string().regex(/^\d{10}$/, "Enter a 10-digit mobile number"), college: z.string().trim().min(1, "Enter your college").max(200) }).superRefine(yearChecks);

/** True once the student has registered and given mobile, college and both years: the gate for every student page. */
export const profileComplete = (m: { registeredAt: Date | null; mobile: string | null; college: string | null; courseStartYear: number | null; passOutYear: number | null; degreeId: string | null; departmentId: string | null }) => !!m.registeredAt && !!m.mobile && !!m.college && m.courseStartYear != null && m.passOutYear != null && !!m.degreeId && !!m.departmentId;

/** One shared schema for the first-time registration form (canvas 02-FirstTime). Email is not here: it comes from the sign-in account. */
export const registrationSchema = z.object({
  fullName: z.string().trim().min(1, "Enter your full name").max(120),
  mobile: z.string().regex(/^\d{10}$/, "Enter a 10-digit mobile number"),
  yearOfStudy: z.enum(YEAR_OPTIONS, { message: "Select your year" }),
  courseStartYear: startYear,
  passOutYear: endYear,
  degreeId: masterId,
  departmentId: masterId,
  college: z.string().trim().min(1, "Enter your college").max(200),
  whatsappOptIn: z.boolean().default(false),
  consent: z.literal(true, { message: "Please confirm to continue" }),
}).superRefine(yearChecks);

export type RegistrationInput = z.input<typeof registrationSchema>;
