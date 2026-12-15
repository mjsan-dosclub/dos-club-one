import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { mobileHackathon, mobileHackathons } from "@/server/mobile/hackathons";
import { GET as listGET } from "@/app/api/mobile/hackathons/route";
import { GET as oneGET } from "@/app/api/mobile/hackathons/[id]/route";
import { resetData } from "../helpers";

// Boards M18, M20 and M24 (Hackathons), DC-301. Same ranking and wording as the web zing pages; changes stay on the website.
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const mk = (tag: string) => db.member.create({ data: { name: `Mhk ${tag}`, email: `mhk-${tag}@example.test`, emailKey: `mhk-${tag}@example.test`, status: "ACTIVE" } });
const wipe = async () => {
  await db.hackathonEvent.deleteMany({ where: { officialUrl: { startsWith: "https://mhk.example.test/" } } });
  await db.member.deleteMany({ where: { emailKey: { startsWith: "mhk-" } } });
};
const ev = (n: string, over: Record<string, unknown> = {}) =>
  db.hackathonEvent.create({ data: { title: `Sample Hackathon ${n}`, organizer: "Sample Organizer", officialUrl: `https://mhk.example.test/${n}`, format: "ONLINE", regStatus: "OPEN", startsOn: new Date("2027-01-12"), endsOn: new Date("2027-01-14"), regDeadline: new Date("2027-01-08"), description: "An education hackathon, beginner friendly.", state: "APPROVED", ...over } });

beforeEach(async () => {
  await resetData();
  await wipe();
});
afterAll(wipe);

describe("mobile hackathons", () => {
  it("has no picks until the student chooses interests, then ranks matching approved events with reasons", async () => {
    const m = await mk("a");
    await ev("one");
    expect(await mobileHackathons(m.id)).toMatchObject({ interests: [], picks: [] });
    const theme = await db.interest.upsert({ where: { group_nameKey: { group: "THEME", nameKey: "education" } }, create: { group: "THEME", name: "Education", nameKey: "education" }, update: { active: true } });
    await db.memberInterest.create({ data: { memberId: m.id, interestId: theme.id } });
    const d = await mobileHackathons(m.id);
    expect(d.interests).toContain("Education");
    expect(d.picks).toHaveLength(1);
    expect(d.picks[0]).toMatchObject({ title: "Sample Hackathon one", organizer: "Sample Organizer", formatLabel: "Online", regLabel: "Open", saved: false });
    expect(d.picks[0].reasons.length).toBeGreaterThan(0);
    expect(d.picks[0]).not.toHaveProperty("bannerUrl");
    const res = await listGET(new Request("http://localhost/api/mobile/hackathons", { headers: await bearer(m.id) }));
    expect(res.status).toBe(200);
    expect((await listGET(new Request("http://localhost/api/mobile/hackathons"))).status).toBe(401);
  });

  it("shows one approved event with place, prize, rewards and the official page; hidden or unknown is 404", async () => {
    const m = await mk("b");
    const e = await ev("two", { prizeKind: "AMOUNT", currency: "INR", prizeValue: 50000, city: "Chennai", country: "India", format: "IN_PERSON", rewards: { create: [{ kind: "CASH", label: "First prize", details: "INR 25,000" }] } });
    const d = (await mobileHackathon(m.id, e.id))!;
    expect(d).toMatchObject({ officialUrl: "https://mhk.example.test/two", place: "Chennai, India", prize: "INR 50,000 cash prizes", ended: false });
    expect(d.rewards).toEqual([{ label: "First prize", details: "INR 25,000" }]);
    expect(d.card.startsOn).toBe("2027-01-12");
    const closed = await ev("three", { regStatus: "CLOSED" });
    expect((await mobileHackathon(m.id, closed.id))!.ended).toBe(true);
    const hidden = await ev("four", { state: "HIDDEN" });
    expect(await mobileHackathon(m.id, hidden.id)).toBeNull();
    expect(await mobileHackathon(m.id, "not-an-id")).toBeNull();
    const h = await bearer(m.id);
    expect((await oneGET(new Request("http://localhost/x", { headers: h }), { params: Promise.resolve({ id: e.id }) })).status).toBe(200);
    expect((await oneGET(new Request("http://localhost/x", { headers: h }), { params: Promise.resolve({ id: hidden.id }) })).status).toBe(404);
    expect((await oneGET(new Request("http://localhost/x"), { params: Promise.resolve({ id: e.id }) })).status).toBe(401);
  });
});
