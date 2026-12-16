import { z } from "zod";

// Student Hackathons (canvas 69 to 74, DC-098 to DC-110). One shared schema for the zing profile.
export const TRAVEL = { REMOTE: "Remote only", NEAR: "Near my city", ANYWHERE: "Anywhere in India" } as const;
export const REPORT_REASONS = { PHONE_OR_PHOTO: "Asked for a phone number or photo", HARASSMENT: "Pressure or harassment", SPAM: "Spam or off-topic message", UNSAFE: "Rude or unsafe behaviour", OTHER: "Something else" } as const;
/** Fair-use limits (OQ-51, approved in DC-099). */
export const LIMITS = { openRequests: 3, perDay: 5, expiryDays: 7, pushesPerDay: 2, quietFrom: 22, quietTo: 8 } as const;

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const text = (max: number, label: string) => z.preprocess(blank, z.string().trim().max(max, `${label} can be ${max} characters at most.`).optional());
// A student may paste the link as the browser shows it, without https:// (owner, 16 Dec 2026). Only a missing scheme is added; plain http and other hosts stay refused.
const withScheme = (v: unknown) => { const b = blank(v); return typeof b === "string" && !/^[a-z][a-z0-9+.-]*:\/\//i.test(b.trim()) ? `https://${b.trim()}` : b; };
const link = (host: RegExp, label: string, hint: string) =>
  z.preprocess(withScheme, z.string().trim().max(200).refine((v) => { try { const u = new URL(v); return u.protocol === "https:" && host.test(u.hostname); } catch { return false; } }, `${label}: ${hint}`).optional());

export const zingSchema = z.object({
  interestIds: z.array(z.string().uuid()).max(60).default([]),
  skills: text(300, "Skills"), tech: text(300, "Tech"), rolesHave: text(200, "Roles you want to play"), rolesLearn: text(200, "Roles you want to learn"),
  contribution: z.preprocess(blank, z.string().trim().min(8, "What you can contribute: 8 to 800 characters.").max(800, "What you can contribute: 8 to 800 characters.").optional()),
  city: text(80, "City"),
  travel: z.preprocess(blank, z.enum(["REMOTE", "NEAR", "ANYWHERE"], { error: "Choose how far you can go." }).optional()),
  linkedin: link(/(^|\.)linkedin\.com$/i, "LinkedIn profile", "use a link like https://linkedin.com/in/yourname"),
  github: link(/^(www\.)?github\.com$/i, "GitHub profile", "use a link like https://github.com/yourname"),
  discord: z.preprocess(blank, z.string().trim().regex(/^[A-Za-z0-9._]{2,32}$/, "Discord username: 2 to 32 letters, numbers, dots or underscores.").optional()),
  useAnswers: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
  showCard: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
}).superRefine((v, ctx) => {
  if ((v.useAnswers || v.showCard) && !(v.linkedin && v.github && v.discord)) ctx.addIssue({ code: "custom", path: ["linkedin"], message: "Add your LinkedIn, GitHub and Discord to turn on matching." });
});
export type ZingInput = z.output<typeof zingSchema>;

export const requestSchema = z.object({ toId: z.string().uuid(), hackathonId: z.string().uuid() });
export const reportSchema = z.object({ requestId: z.string().uuid(), reason: z.enum(Object.keys(REPORT_REASONS) as [keyof typeof REPORT_REASONS, ...(keyof typeof REPORT_REASONS)[]], { error: "Choose what went wrong." }) });
export const decisionSchema = z.object({ decision: z.enum(["REMOVE", "WARN", "DISMISS"]), note: z.string().trim().min(3, "Write what you checked and why you decided this.").max(1000, "The note can be 1000 characters at most.") });
export const interestSchema = z.object({ group: z.enum(["THEME", "TECH", "FORMAT", "LEVEL"], { error: "Choose a group." }), name: z.string().trim().min(2, "Name: 2 to 40 characters.").max(40, "Name: 2 to 40 characters."), description: z.preprocess(blank, z.string().trim().max(120).optional()) });
