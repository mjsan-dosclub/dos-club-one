import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { clearOsfContent } from "../helpers";
import { signInStats } from "@/server/public-stats";

const NOW = Date.parse("2026-12-05T10:00:00Z");
beforeEach(async () => { await clearOsfContent(); });

describe("sign-in page numbers come from real OSF data (DC-065)", () => {
  it("ST01 counts held, real episodes and their registrations; ignores test, inactive and future ones", async () => {
    const mk = (n: number, over: Record<string, unknown> = {}) => db.osfEpisodes.create({ data: { episode_number: n, title: `E${n}`, event_date: new Date("2026-11-20T00:00:00Z"), is_active: true, ...over } });
    const a = await mk(1), b = await mk(2);
    await mk(3, { is_test: true }); await mk(4, { is_active: false }); await mk(5, { event_date: new Date("2026-12-11T00:00:00Z") });
    const t = await mk(6, { is_test: true });
    for (const [i, e] of [[1, a], [2, a], [3, b], [4, t]] as const) {
      const s = await db.osfStudents.create({ data: { email: `s${i}@example.test`, full_name: `S${i}` } });
      await db.osfEpisodeRegistrations.create({ data: { student_id: s.id, episode_id: e.id } });
    }
    expect(await signInStats(NOW)).toEqual({ episodes: 2, registrations: 3 });
  });
  it("ST02 with no data both are zero", async () => {
    expect(await signInStats(NOW)).toEqual({ episodes: 0, registrations: 0 });
  });
});
