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
