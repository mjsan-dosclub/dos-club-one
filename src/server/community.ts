import { db } from "@/lib/db";
import { AWARDS, type AwardKey } from "@/server/hall-of-fame";

// Tips and hall of fame for students (canvas 10). Read only, from the OSF tables the admin already fills.
// Only PUBLISHED tips, and only awards that are published AND have the student's consent, are ever returned (same rule as the public website).

export type CommunityTip = { id: number; text: string; episode: number | null; ofTheWeek: boolean };
export type CommunityAward = { key: AwardKey; label: string; name: string; college: string | null; stat: string | null };

const ORDER = Object.keys(AWARDS) as AwardKey[];

export async function communityData(now = new Date()) {
  const [tips, fame] = await Promise.all([
    db.osfTips.findMany({
      where: { published_at: { not: null, lte: now } },
      orderBy: [{ is_tip_of_week: "desc" }, { published_at: "desc" }, { id: "desc" }],
      take: 12,
      select: { id: true, text: true, is_tip_of_week: true, episodes: { select: { episode_number: true } } },
    }),
    db.osfHallOfFame.findMany({
      where: { is_published: true, consent_confirmed: true },
      orderBy: [{ episodes: { event_date: "desc" } }, { id: "asc" }],
      select: { episode_id: true, award: true, display_name: true, college: true, stat: true, episodes: { select: { episode_number: true } } },
    }),
  ]);
  const latest = fame[0]?.episode_id ?? null;
  const awards: CommunityAward[] = fame
    .filter((a) => a.episode_id === latest && (ORDER as string[]).includes(a.award))
    .sort((a, b) => ORDER.indexOf(a.award as AwardKey) - ORDER.indexOf(b.award as AwardKey))
    .map((a) => ({ key: a.award as AwardKey, label: AWARDS[a.award as AwardKey], name: a.display_name, college: a.college, stat: a.stat }));
  return {
    tips: tips.map<CommunityTip>((t) => ({ id: t.id, text: t.text, episode: t.episodes?.episode_number ?? null, ofTheWeek: t.is_tip_of_week })),
    hallEpisode: fame[0]?.episodes?.episode_number ?? null,
    awards,
  };
}
