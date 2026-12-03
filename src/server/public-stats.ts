import "server-only";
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

/** Starred speakers from the shared speaker library for the sign-in page (canvas 01, N11): shown on the website, starred, ones with a photo first. Public-safe fields only. */
export async function signInSpeakers(limit = 6): Promise<SignInSpeaker[]> {
  const rows = await db.osfSpeakers.findMany({
    where: { is_published: true, is_featured: true },
    orderBy: [{ updated_at: "desc" }, { id: "desc" }],
    take: 40,
    select: { id: true, name: true, honorific: true, designation: true, company: true, photo_url: true },
  });
  const photo = (u: string | null) => (u && /^https:\/\//i.test(u) ? u : null);
  return rows
    .map((s) => ({ id: s.id, name: [s.honorific, s.name].filter(Boolean).join(" "), role: [s.designation, s.company].filter(Boolean).join(" · "), photo: photo(s.photo_url) }))
    .sort((a, b) => Number(!!b.photo) - Number(!!a.photo))
    .slice(0, limit);
}
