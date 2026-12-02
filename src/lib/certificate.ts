import { randomInt } from "node:crypto";
import { z } from "zod";
import { dayLabel } from "./student-sessions";

// Certificate rules (DC-053 F, docs/certificate/SPEC.md). Pure functions: no database, no network.

// No 0, O, 1, I or L, so an ID read aloud or typed from a printout is not confused.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const group = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
export const newCertificateId = () => `OSF-${group()}-${group()}-${group()}`;
export const CERTIFICATE_ID_RE = /^OSF-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/;
export const isCertificateId = (v: string) => CERTIFICATE_ID_RE.test(v);

export const VERIFY_BASE = "https://osf.descienceosclub.com/verify";
export const verifyUrl = (id: string) => `${VERIFY_BASE}/${id}`;

/** The name as printed: capitals, single spaces (DC-053 F). */
export const printedName = (name: string) => name.trim().replace(/\s+/g, " ").toUpperCase();

export const certificateNameSchema = z
  .string({ error: "Enter your name as it should appear on certificates." })
  .trim()
  .min(2, "Enter your name as it should appear on certificates.")
  .max(80, "Use 80 characters or fewer.")
  .regex(/^[\p{L}][\p{L}\p{M}.'’ -]*$/u, "Use letters, spaces, dots, hyphens and apostrophes only.");

export const reasonSchema = z.string({ error: "Give a reason." }).trim().min(3, "Give a reason (at least 3 characters).").max(300, "Use 300 characters or fewer.");

/** "Friday, December 4, 2026" (the sample's form). Printed once; the issue date is stored, not printed. */
export function sessionDateLong(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  const weekday = dayLabel(day, true).split(" ")[0];
  return `${weekday}, ${d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}`;
}

export const certificateFileName = (episode: number, kind: "PARTICIPATION" | "RECOGNITION") =>
  `EP ${episode} Open Source Friday ${kind === "PARTICIPATION" ? "Participation" : "Speaker Recognition"} Certificate`;

/** The 40-minute rule, to the second (SCOPE). */
export const earnsCertificate = (seconds: number) => seconds >= 40 * 60;

/** LinkedIn's own help page for adding a certification by hand (checked 2 Dec 2026). The per-certificate "Add to Profile" link is not offered by LinkedIn any more (OQ-43). */
export const LINKEDIN_ADD_HELP_URL = "https://www.linkedin.com/help/linkedin/answer/a567169";
export const ISSUER_NAME = "Descience Opensource Club";

/** The values to paste into LinkedIn's "Add license or certification" form, in the order of its fields. */
export function linkedinDetails(c: { certificateTitle: string; certificateId: string; issuedAt: Date }): { label: string; value: string }[] {
  const issued = c.issuedAt.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  return [
    { label: "Name", value: c.certificateTitle },
    { label: "Issuing organization", value: ISSUER_NAME },
    { label: "Issue date", value: issued },
    { label: "Credential ID", value: c.certificateId },
    { label: "Credential URL", value: verifyUrl(c.certificateId) },
  ];
}
