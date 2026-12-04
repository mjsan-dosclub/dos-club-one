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
