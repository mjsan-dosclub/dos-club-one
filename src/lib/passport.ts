import { randomInt } from "node:crypto";
import { z } from "zod";

// Passport rules (DC-121, DC-122, DC-123). Pure functions: no database, no network.

// No 0, O, 1, I or L, so an ID read aloud or typed from a printout is not confused (same alphabet as certificates).
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const group = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
export const newPassportId = () => `DOSCLUB-PASS-${group()}-${group()}`;
export const PASSPORT_ID_RE = /^DOSCLUB-PASS-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/;
export const isPassportId = (v: string) => PASSPORT_ID_RE.test(v);

/** The public check page lives on the OSF host; One serves its data (DC-122, DC-123). */
export const PASSPORT_CHECK_BASE = "https://osf.descienceosclub.com/verify/passport";
export const passportCheckUrl = (id: string) => `${PASSPORT_CHECK_BASE}/${id}`;
export const passportFileName = (id: string) => `DOS-Club-Passport-${id}.pdf`;

export type PassportStatus = "active" | "deactivated" | "expired";

/** The exact labels of the skills table (A08, rule 9). */
export const SKILL_LABELS = { workshop: "Workshop exposure", self: "Self-reported", verified: "Verified by DOS Club" } as const;

export const PASSPORT_STEPS = [
  { key: "education", label: "Education: degree, department, year of joining, passing-out year", href: "/student/profile" },
  { key: "skills", label: "Key skills", href: "/student" },
  { key: "linkedin", label: "LinkedIn link", href: "/student/profile" },
  { key: "github", label: "GitHub link", href: "/student/profile" },
  { key: "certificate", label: "At least one session with a certificate", href: "/sessions" },
] as const;
export type PassportStepKey = (typeof PASSPORT_STEPS)[number]["key"];

/** Only contact details can be switched on; everything else is always shown (honest sheet, DC-121). Both default to off. */
export const passportChoicesSchema = z
  .object({ showEmail: z.boolean({ error: "Choose yes or no" }), showMobile: z.boolean({ error: "Choose yes or no" }) })
  .strict();
export type PassportChoices = z.infer<typeof passportChoicesSchema>;

/** A speaker is shown by name and designation, never the company (rule 6). */
export const speakerLine = (name: string | null | undefined, designation: string | null | undefined) => [name?.trim(), designation?.trim()].filter(Boolean).join(", ");
