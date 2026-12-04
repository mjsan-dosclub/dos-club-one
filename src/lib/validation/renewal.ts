import { z } from "zod";

// Master's claim (DC-161, DC-162): a degree level and one student ID card, JPG only, up to 2 MB.
// TODO(QUESTION) OQ-177: the degree level list is not drawn beyond `Master's`; the two options mirror the checkbox words.
export const DEGREE_LEVELS = ["Master's", "Another degree"] as const;
export const claimSchema = z.object({ degreeLevel: z.enum(DEGREE_LEVELS, { message: "Select your degree level" }) });

export const ID_CARD_MAX_BYTES = 2 * 1024 * 1024;

/** Extension, MIME type, size and the first bytes must all say JPG (CLAUDE.md section 6). Returns the message to show, or null when fine. */
export function idCardProblem(i: { name: string; mime: string; bytes: Uint8Array }): string | null {
  if (i.bytes.length === 0) return "Choose your student ID card.";
  if (i.bytes.length > ID_CARD_MAX_BYTES) return "The ID card is larger than 2 MB. Send a smaller JPG.";
  if (!/\.jpe?g$/i.test(i.name) || i.mime !== "image/jpeg") return "The ID card must be a JPG.";
  const b = i.bytes;
  if (!(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) return "The ID card must be a JPG.";
  return null;
}

// Super Admin's decision on a claim (board 100). The reason is shown to the student.
// TODO(QUESTION) OQ-180: the board gives no length limit for the reason; 500 characters is used.
export const REASON_MAX = 500;
export const claimDecisionSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("APPROVE") }),
  z.object({ decision: z.literal("NOT_APPROVE"), reason: z.string().trim().min(1, "Write the reason the student will see").max(REASON_MAX, `The reason can be up to ${REASON_MAX} characters`) }),
]);
export const reviewListSchema = z.object({
  status: z.enum(["pending", "approved", "rejected", "all"]).default("pending"),
  search: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(20).max(200).default(20),
});
