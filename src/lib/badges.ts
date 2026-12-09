import { fridayStats, type Opportunity } from "./friday-progress";

// The badges (owner sheet DC-256; rules DC-254, DC-257). Pure functions, no database. Only the badges whose rule can be checked from
// records we already hold are evaluated here ("derived"); the rest are shown locked until their record exists (see DECISIONS OQ-237).

export type BadgeGroup = "learning" | "capability" | "community";
export type BadgeSource = "derived" | "manual" | "later";
export type BadgeDef = { key: string; name: string; group: BadgeGroup; hue: string; source: BadgeSource; how: string };

export const BADGES: BadgeDef[] = [
  { key: "first-step", name: "First Step", group: "learning", hue: "grey", source: "later", how: "Skills DNA done" },
  { key: "emerging-learner", name: "Emerging Learner", group: "learning", hue: "green", source: "derived", how: "10 qualified" },
  { key: "consistent-learner", name: "Consistent Learner", group: "learning", hue: "blue", source: "derived", how: "20 qualified" },
  { key: "committed-learner", name: "Committed Learner", group: "learning", hue: "purple", source: "derived", how: "30 qualified" },
  { key: "distinguished-learner", name: "Distinguished Learner", group: "learning", hue: "teal", source: "derived", how: "40 qualified" },
  { key: "fridays-champion", name: "52 Fridays Champion", group: "learning", hue: "gold", source: "derived", how: "52 qualified" },
  { key: "friday-streak-7", name: "7-Friday Streak", group: "learning", hue: "orange", source: "derived", how: "7 qualified Fridays in a row" },
  { key: "curious-mind", name: "Curious Mind", group: "learning", hue: "indigo", source: "derived", how: "Qualified in 3 topic areas" },
  { key: "problem-solver", name: "Problem Solver", group: "capability", hue: "royal", source: "later", how: "Needs an approved assessment" },
  { key: "builder", name: "Builder", group: "capability", hue: "steel", source: "later", how: "First reviewed project" },
  { key: "open-source-contributor", name: "Open Source Contributor", group: "capability", hue: "jade", source: "later", how: "Needs GitHub (optional)" },
  { key: "hackathon-champion", name: "Hackathon Champion", group: "capability", hue: "gold", source: "later", how: "Checked result" },
  { key: "team-builder", name: "Team Builder", group: "community", hue: "royal", source: "later", how: "First completed team project" },
  { key: "peer-mentor", name: "Peer Mentor", group: "community", hue: "jade", source: "later", how: "Approved peer session" },
  { key: "chapter-ambassador", name: "Chapter Ambassador", group: "community", hue: "violet", source: "manual", how: "Given by a Super Admin" },
  { key: "lead-ambassador", name: "Lead Ambassador", group: "community", hue: "gold", source: "manual", how: "Given by a Super Admin, leads more than one chapter" },
];

export type BadgeInput = Opportunity & { domain: string | null };
export type DerivedBadge = { key: string; earned: boolean; have: number; need: number };

const TIERS: [string, number][] = [["emerging-learner", 10], ["consistent-learner", 20], ["committed-learner", 30], ["distinguished-learner", 40], ["fridays-champion", 52]];

export function evaluateDerived(all: BadgeInput[]): DerivedBadge[] {
  const stats = fridayStats(all);
  const domains = new Set(all.filter((o) => o.held && o.qualified).map((o) => (o.domain ?? "").trim().toLowerCase()).filter(Boolean));
  const out: DerivedBadge[] = TIERS.map(([key, need]) => ({ key, earned: stats.qualified >= need, have: Math.min(stats.qualified, need), need }));
  out.push({ key: "friday-streak-7", earned: stats.longestStreak >= 7, have: Math.min(stats.longestStreak, 7), need: 7 });
  out.push({ key: "curious-mind", earned: domains.size >= 3, have: Math.min(domains.size, 3), need: 3 });
  return out;
}
