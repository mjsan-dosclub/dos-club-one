import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { communityData } from "@/server/community";
import { resetData } from "../helpers";

const NOW = new Date("2026-12-03T10:00:00Z");

async function episode(n: number, day: string) {
  return db.osfEpisodes.create({ data: { episode_number: n, title: `Episode ${n}`, event_date: new Date(`${day}T00:00:00Z`), is_active: true } });
}

beforeEach(async () => {
  await resetData();
  await db.osfHallOfFame.deleteMany();
  await db.osfTips.deleteMany();
  await db.osfEpisodes.deleteMany({ where: { episode_number: { in: [19, 20] } } });
});

describe("Tips and hall of fame for students (canvas 10)", () => {
  it("COM01 only published tips show, the tip of the week first, then newest; drafts and future dates are hidden", async () => {
    const e = await episode(20, "2026-11-27");
    await db.osfTips.create({ data: { text: "Older tip", episode_id: e.id, published_at: new Date("2026-11-01T00:00:00Z") } });
    await db.osfTips.create({ data: { text: "Newer tip", published_at: new Date("2026-11-20T00:00:00Z") } });
    await db.osfTips.create({ data: { text: "Tip of the week", episode_id: e.id, is_tip_of_week: true, published_at: new Date("2026-11-10T00:00:00Z") } });
    await db.osfTips.create({ data: { text: "A draft", published_at: null } });
    await db.osfTips.create({ data: { text: "Not yet", published_at: new Date("2026-12-31T00:00:00Z") } });
    const d = await communityData(NOW);
    expect(d.tips.map((t) => t.text)).toEqual(["Tip of the week", "Newer tip", "Older tip"]);
    expect(d.tips[0]).toMatchObject({ ofTheWeek: true, episode: 20 });
  });

  it("COM02 the hall of fame shows the latest session's awards that are published (which needs consent), in award order", async () => {
    const old = await episode(19, "2026-11-20");
    const cur = await episode(20, "2026-11-27");
    const row = (episode_id: number, award: string, display_name: string, over: Record<string, unknown> = {}) =>
      db.osfHallOfFame.create({ data: { episode_id, award, display_name, college: "Sample College", consent_confirmed: true, is_published: true, ...over } });
    await row(old.id, "first_to_register", "Old Winner");
    await row(cur.id, "most_interactive", "Student C");
    await row(cur.id, "first_to_register", "Student A");
    await row(cur.id, "stayed_longest", "Hidden: not published", { is_published: false });
    const d = await communityData(NOW);
    expect(d.hallEpisode).toBe(20);
    expect(d.awards.map((a) => [a.label, a.name])).toEqual([["First to register", "Student A"], ["Interacted the most", "Student C"]]);
  });

  it("COM03 nothing published gives empty lists, not an error", async () => {
    expect(await communityData(NOW)).toEqual({ tips: [], hallEpisode: null, awards: [] });
  });
});
