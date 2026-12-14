import "server-only";
import { ensureStudentForMember } from "@/server/member-student";
import { getProfile } from "@/server/profile";
import { updateAbout } from "@/server/profile-sections";

type Meta = { userAgent?: string | null };

/** Headline and summary on the phone (DC-320). */
export async function mobileAbout(memberId: string) {
  const p = await getProfile(await ensureStudentForMember(memberId));
  return { headline: p.about.headline, summary: p.about.summary, maxHeadline: 250, maxSummary: 2000 };
}

/** Saves with the web's code (limits, audit row and all). */
export async function mobileSaveAbout(memberId: string, body: unknown, meta: Meta) {
  await updateAbout(await ensureStudentForMember(memberId), body, `student:${memberId}`, meta);
}
