import "server-only";
import { speakerPictures } from "./stored-pictures";
import { osfPhotoById, speakerPhotoSrc, storedPhotoSrc } from "@/lib/speaker-photo";
import { osfSpeakerPhotos } from "./osf-photos";
import { db } from "@/lib/db";

/** The sign-in page totals (DC-094): college chapters and registered students in all of them. Shown only from this many students, while the numbers are small they stay hidden. */
export const SIGN_IN_TOTALS_MIN_STUDENTS = 500;
export async function signInTotals(): Promise<{ chapters: number; students: number; show: boolean }> {
  const [chapters, students] = await Promise.all([
    db.chapter.count({ where: { kind: "COLLEGE", deletedAt: null } }),
    db.member.count({ where: { status: { not: "DEACTIVATED" }, registeredAt: { not: null }, chapterId: { not: null } } }),
  ]);
  return { chapters, students, show: students >= SIGN_IN_TOTALS_MIN_STUDENTS };
}

export type SignInSpeaker = { id: number; name: string; role: string; photo: string | null };

/** Starred speakers from the shared speaker library for the sign-in page (canvas 01, N11). Public-safe fields only. */
export async function signInSpeakers(limit = 6, deps: { osfPhotos?: () => Promise<Map<number, string> | null> } = {}): Promise<SignInSpeaker[]> {
  // Only speakers marked as favourite (starred) and shown on the website, in a new random order on every visit, like the OSF home page.
  const rows = await db.osfSpeakers.findMany({
    where: { is_published: true, is_featured: true },
    select: { id: true, name: true, honorific: true, designation: true, company: true, updated_at: true },
  });
  const pictures = await speakerPictures(rows.map((r) => r.id));
  const base = process.env.SUPABASE_URL;
  const osf = await (deps.osfPhotos ?? osfSpeakerPhotos)(); // which speakers have a picture on the OSF server; null when it cannot be reached
  const all = rows.map((r) => ({ ...r, photo_url: pictures.get(r.id) ?? null })).map((s) => ({ id: s.id, name: [s.honorific, s.name].filter(Boolean).join(" "), role: [s.designation, s.company].filter(Boolean).join(" · "), photo: storedPhotoSrc(s.photo_url, s.id, s.updated_at) ?? speakerPhotoSrc(s.photo_url, base) ?? speakerPhotoSrc(osf?.get(s.id), base) ?? (osf ? null : osfPhotoById(s.id, s.updated_at)) }));
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j]!, all[i]!]; }
  return all.sort((a, b) => Number(!!b.photo) - Number(!!a.photo)).slice(0, limit); // ones with a picture first; the rest show initials
}
