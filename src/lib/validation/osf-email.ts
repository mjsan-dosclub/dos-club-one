import { z } from "zod";

// Calls from the OSF site that make One send email (DC-231, docs/OSF_CENTRAL_EMAIL_BRIEF.md). OSF never sends a subject or HTML: One owns the wording.
const email = z.string().trim().toLowerCase().email().max(254);
const name = z.string().trim().min(1).max(120);
const text = (max: number) => z.string().trim().min(1).max(max);

const lounge = z.object({ code: z.string().regex(/^\d{6}$/), episode: z.number().int().min(1).max(9999), expiresInMinutes: z.number().int().min(1).max(120) });
const pitchReceived = z.object({ name, pitchTitle: text(200), domainLabel: text(120).optional(), callTime: text(60).optional() });
const pitchAlert = z.object({ pitchTitle: text(200), speakerName: name, adminUrl: z.string().url().max(500).refine((u) => u.startsWith("https://"), "https only") });

export const osfTemplates = { osf_lounge_code: lounge, osf_speaker_pitch_received: pitchReceived, osf_speaker_pitch_alert: pitchAlert } as const;
export type OsfTemplate = keyof typeof osfTemplates;

export const osfEmailSchema = z.object({
  template: z.enum(["osf_lounge_code", "osf_speaker_pitch_received", "osf_speaker_pitch_alert"]),
  to: email,
  toName: name.optional(),
  data: z.record(z.string(), z.unknown()),
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const OUTREACH_BATCH_MAX = 50;
export const outreachBatchSchema = z.object({
  template: z.literal("osf_outreach_invite"),
  campaignId: z.string().trim().min(1).max(120),
  subject: text(200),
  body: text(10_000),
  recipients: z.array(z.object({ to: email, toName: name.optional(), idempotencyKey: z.string().trim().min(8).max(120) })).min(1).max(OUTREACH_BATCH_MAX),
});

export const corporateSchema = z.object({
  paymentRef: z.string().trim().min(1).max(120),
  company: text(200),
  contact: name,
  email,
  mobile: z.string().trim().regex(/^\d{10}$/),
  gstin: z.string().trim().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/).optional(),
  price: z.number().int().min(0).max(10_000_000),
  gatewayCharge: z.number().min(0).max(10_000_000),
  amountRupees: z.number().min(0).max(10_000_000),
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => !Number.isNaN(Date.parse(s)), "date"),
});
export type CorporateInput = z.infer<typeof corporateSchema>;
