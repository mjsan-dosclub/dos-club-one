import { z } from "zod";

// Super Admin notifications (canvas 77, 78). The seven types are final for launch (DC-105); anything else needs a new DECISIONS row.
export const NOTIF_TYPES = {
  MEMBER_REPORT: { label: "Member report", module: "HACKATHONS", action: "Review" },
  SCRAPED_WAITING: { label: "Review queue", module: "HACKATHONS", action: "Open queue" },
  NEW_TAGS: { label: "New tags", module: "HACKATHONS", action: "Map tags" },
  SPEAKER_PITCH: { label: "Speaker pitch", module: "EVENTS", action: "Open" },
  SECOND_ACCOUNT: { label: "Approval request", module: "PLATFORM", action: "Decide" },
  ATTENDANCE_REVIEW: { label: "Attendance", module: "EVENTS", action: "Review" },
  SEAT_PAYMENT_FAILED: { label: "Payment failed", module: "PLATFORM", action: "Open" },
} as const;
export type NotifType = keyof typeof NOTIF_TYPES;
export const NOTIF_MODULES = { EVENTS: "Events", HACKATHONS: "Hackathons", PLATFORM: "Platform" } as const;
export const RETENTION_CHOICES = [30, 60, 90, 180, 0] as const; // 0 = Keep until I delete
export const PAGE_SIZE = 20; // DC-107
export const BELL_SIZE = 5;

const opt = (v: unknown) => (v === "" || v === null ? undefined : v);
export const notifQuerySchema = z.object({
  tab: z.preprocess(opt, z.enum(["all", "unread", "action"]).default("all")),
  module: z.preprocess(opt, z.enum(["EVENTS", "HACKATHONS", "PLATFORM"]).optional()),
  type: z.preprocess(opt, z.enum(Object.keys(NOTIF_TYPES) as [NotifType, ...NotifType[]]).optional()),
  date: z.preprocess(opt, z.enum(["today", "7d", "30d"]).optional()),
  cursor: z.preprocess(opt, z.string().max(120).optional()), // "<ISO time>|<id>"
});
export type NotifQuery = z.output<typeof notifQuerySchema>;

export const notifSettingsSchema = z.object({
  retentionDays: z.coerce.number().refine((n) => (RETENTION_CHOICES as readonly number[]).includes(n), "Choose one of the listed times."),
  pushEnabled: z.preprocess((v) => v === true || v === "true" || v === "on", z.boolean()),
});
export const adminPushSchema = z.object({ endpoint: z.string().url().max(500), p256dh: z.string().min(10).max(200), auth: z.string().min(6).max(100) });
