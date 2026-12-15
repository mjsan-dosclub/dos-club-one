import "server-only";
import { communityData } from "@/server/community";

/** Board M12 (Tips and hall of fame): the same data as the web page. Published tips, and the latest awards that are published with the student's consent (DC-297). */
export async function mobileCommunity(now = new Date()) {
  const d = await communityData(now);
  return {
    tips: d.tips.map((t) => ({ id: t.id, text: t.text, episode: t.episode })),
    hallEpisode: d.hallEpisode,
    awards: d.awards.map((a) => ({ key: a.key, label: a.label, name: a.name, college: a.college })),
  };
}
