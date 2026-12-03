import { z } from "zod";

// Announcements (canvas 53, DC-088). Type: a new role or a new skill (the two the scope names, N06). Message: 120 characters, as the canvas counter shows.
export const ANNOUNCEMENT_TYPES = { NEW_ROLE: "New role added", NEW_SKILL: "New skill added" } as const;
export const MESSAGE_MAX = 120;

const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const announcementSchema = z.object({
  type: z.enum(["NEW_ROLE", "NEW_SKILL"], { error: "Choose the type." }),
  subjectId: z.string({ error: "Choose the role or skill." }).trim().min(1, "Choose the role or skill.").max(100),
  message: z.string({ error: "Write the message." }).trim().min(1, "Write the message.").max(MESSAGE_MAX, `Message can be ${MESSAGE_MAX} characters at most.`),
  showBanner: checkbox,
  sendPush: checkbox,
  mode: z.enum(["now", "schedule"], { error: "Choose Send now or Schedule." }),
  scheduledFor: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.").optional()),
}).refine((v) => v.mode === "now" || !!v.scheduledFor, { path: ["scheduledFor"], message: "Choose the date to send." });
