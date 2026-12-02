import { z } from "zod";
import { pageSchema } from "./event";

// Speaker pitches (OSF speaker-applications.js). Statuses and the thank-you email states are fixed lists.
export const PITCH_STATUSES = ["new", "contacted", "scheduled", "declined"] as const;
export type PitchStatus = (typeof PITCH_STATUSES)[number];
export const PITCH_STATUS_LABEL: Record<PitchStatus, string> = { new: "New", contacted: "Contacted", scheduled: "Scheduled", declined: "Declined" };
export const THANK_YOU_STATES = ["not_requested", "pending", "sending", "sent", "failed", "unknown", "skipped"] as const;
export type ThankYouState = (typeof THANK_YOU_STATES)[number];
export const THANK_YOU_LABEL: Record<ThankYouState, string> = { not_requested: "Not requested", pending: "Pending", sending: "Sending", sent: "Sent", failed: "Failed", unknown: "Unknown", skipped: "Skipped" };

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid received date.").refine((d) => new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d, "Choose a valid received date.");

export const pitchListSchema = pageSchema.extend({
  search: z.string().trim().max(150).optional(),
  // New is the default (OSF); "all" lists every status.
  status: z.enum([...PITCH_STATUSES, "all"], { error: "Invalid status filter." }).default("new"),
  domain: z.string().trim().max(40).optional(),
  from: date.optional(),
  to: date.optional(),
  sort: z.enum(["newest", "oldest", "name", "name_desc", "title", "title_desc", "company", "company_desc"], { error: "Invalid sort." }).default("newest"),
});

export const pitchStatusSchema = z.object({ status: z.enum(PITCH_STATUSES, { error: "Choose a valid status." }) });
