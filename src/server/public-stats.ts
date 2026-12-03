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
  // Published speakers; starred first, then newest. Ones with a stored photo come before ones without (initials).
  const rows = await db.osfSpeakers.findMany({
    where: { is_published: true },
    orderBy: [{ is_featured: "desc" }, { updated_at: "desc" }, { id: "desc" }],
    take: 60,
    select: { id: true, name: true, honorific: true, designation: true, company: true, photo_url: true, is_featured: true },
  });
  const base = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  // Stored as a full https address (what the Events upload returns); a bare storage path is joined to our storage host.
  const photo = (u: string | null) => {
    const v = u?.trim();
    if (!v) return null;
    if (/^https:\/\//i.test(v)) return v;
    if (base && /^\/?storage\/v1\/object\/public\//.test(v)) return `${base}/${v.replace(/^\//, "")}`;
    return null;
  };
  return rows
    .map((s) => ({ id: s.id, star: s.is_featured, name: [s.honorific, s.name].filter(Boolean).join(" "), role: [s.designation, s.company].filter(Boolean).join(" · "), photo: photo(s.photo_url) }))
    .sort((a, b) => Number(!!b.photo) - Number(!!a.photo) || Number(b.star) - Number(a.star))
    .slice(0, limit)
    .map((s) => ({ id: s.id, name: s.name, role: s.role, photo: s.photo }));
}
