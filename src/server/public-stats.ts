import "server-only";
import { osfPhotoById, speakerPhotoSrc } from "@/lib/speaker-photo";
import { osfSpeakerPhotos } from "./osf-photos";
import { db } from "@/lib/db";

/** Real numbers for the sign-in page (DC-065): sessions already held and registrations for them. Test and inactive sessions never count. */
export async function signInStats(now = Date.now()): Promise<{ episodes: number; registrations: number }> {
  const held = { is_test: false, OR: [{ is_active: true }, { is_active: null }], event_date: { lte: new Date(now) } };
  const [episodes, registrations] = await Promise.all([
    db.osfEpisodes.count({ where: held }),
    db.osfEpisodeRegistrations.count({ where: { episodes: held } }),
  ]);
  return { episodes, registrations };
}

export type SignInSpeaker = { id: number; name: string; role: string; photo: string | null };

/** Starred speakers from the shared speaker library for the sign-in page (canvas 01, N11). Public-safe fields only. */
export async function signInSpeakers(limit = 6, deps: { osfPhotos?: () => Promise<Map<number, string> | null> } = {}): Promise<SignInSpeaker[]> {
  // Only speakers marked as favourite (starred) and shown on the website, in a new random order on every visit, like the OSF home page.
  const rows = await db.osfSpeakers.findMany({
    where: { is_published: true, is_featured: true },
    select: { id: true, name: true, honorific: true, designation: true, company: true, photo_url: true, updated_at: true },
  });
  const base = process.env.SUPABASE_URL;
  const osf = await (deps.osfPhotos ?? osfSpeakerPhotos)(); // which speakers have a picture on the OSF server; null when it cannot be reached
  const all = rows.map((s) => ({ id: s.id, name: [s.honorific, s.name].filter(Boolean).join(" "), role: [s.designation, s.company].filter(Boolean).join(" · "), photo: speakerPhotoSrc(s.photo_url, base) ?? speakerPhotoSrc(osf?.get(s.id), base) ?? (osf ? null : osfPhotoById(s.id, s.updated_at)) }));
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j]!, all[i]!]; }
  return all.sort((a, b) => Number(!!b.photo) - Number(!!a.photo)).slice(0, limit); // ones with a picture first; the rest show initials
}
