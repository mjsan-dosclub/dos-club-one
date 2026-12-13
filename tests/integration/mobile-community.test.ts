import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { mobileCommunity } from "@/server/mobile/community";
import { GET as communityGET } from "@/app/api/mobile/community/route";
import { clearOsfContent, resetData } from "../helpers";

// Board M12 (Tips and hall of fame), DC-297. The phone reads the same data as the web page.
const NOW = new Date("2026-12-03T10:00:00Z");
const episode = (n: number, day: string) => db.osfEpisodes.create({ data: { episode_number: n, title: `Episode ${n}`, event_date: new Date(`${day}T00:00:00Z`), is_active: true } });

beforeEach(async () => {
  await resetData();
  await clearOsfContent();
  await db.member.deleteMany({ where: { emailKey: { startsWith: "mcm-" } } });
});

describe("mobile community", () => {
  it("lists published tips (tip of the week first) and the latest session's published awards, without the student's stat", async () => {
    const old = await episode(19, "2026-11-20");
    const cur = await episode(20, "2026-11-27");
    await db.osfTips.create({ data: { text: "Newer tip", published_at: new Date("2026-11-20T00:00:00Z") } });
    await db.osfTips.create({ data: { text: "Tip of the week", episode_id: cur.id, is_tip_of_week: true, published_at: new Date("2026-11-10T00:00:00Z") } });
    await db.osfTips.create({ data: { text: "A draft", published_at: null } });
    const row = (episode_id: number, award: string, display_name: string, over: Record<string, unknown> = {}) =>
      db.osfHallOfFame.create({ data: { episode_id, award, display_name, college: "Sample College", stat: "42 min", consent_confirmed: true, is_published: true, ...over } });
    await row(old.id, "first_to_register", "Old Winner");
    await row(cur.id, "stayed_longest", "Student B");
    await row(cur.id, "first_to_register", "Student A");
    await row(cur.id, "most_interactive", "No consent", { consent_confirmed: false, is_published: false });
    const c = await mobileCommunity(NOW);
    expect(c.tips.map((t) => [t.text, t.episode])).toEqual([["Tip of the week", 20], ["Newer tip", null]]);
    expect(c.hallEpisode).toBe(20);
    expect(c.awards).toEqual([
      { key: "first_to_register", label: "First to register", name: "Student A", college: "Sample College" },
      { key: "stayed_longest", label: "Stayed the longest", name: "Student B", college: "Sample College" },
    ]);
  });

  it("nothing published gives empty lists", async () => {
    expect(await mobileCommunity(NOW)).toEqual({ tips: [], hallEpisode: null, awards: [] });
  });

  it("the route needs a phone session", async () => {
    expect((await communityGET(new Request("http://localhost/api/mobile/community"))).status).toBe(401);
    const m = await db.member.create({ data: { name: "Com M", email: "mcm-a@example.test", emailKey: "mcm-a@example.test", status: "ACTIVE", activatedAt: new Date() } });
    const token = await createMemberSession(m.id, { ttlMs: MOBILE_SESSION_MS });
    const res = await communityGET(new Request("http://localhost/api/mobile/community", { headers: { authorization: `Bearer ${token}` } }));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toMatchObject({ tips: [], awards: [] });
    await db.memberSession.deleteMany({ where: { memberId: m.id } });
    await db.member.delete({ where: { id: m.id } });
  });
});
