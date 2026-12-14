import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { mobileTeam } from "@/server/mobile/zing-tabs";
import { POST } from "@/app/api/mobile/hackathons/requests/route";
import { LIMITS } from "@/lib/validation/zing";
import { resetData } from "../helpers";

// Asking a suggested teammate from the phone (DC-328): the web's own checks and limits.
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const mk = (tag: string) => db.member.create({ data: { name: `Mtr ${tag}`, email: `mtr-${tag}@example.test`, emailKey: `mtr-${tag}@example.test`, status: "ACTIVE", college: "Sample College of Technology" } });
const wipe = async () => {
  await db.hackathonEvent.deleteMany({ where: { officialUrl: { startsWith: "https://mtr.example.test/" } } });
  await db.member.deleteMany({ where: { emailKey: { startsWith: "mtr-" } } });
};
const ev = (n: string) =>
  db.hackathonEvent.create({ data: { title: `Sample Hackathon ${n}`, organizer: "Sample Organizer", officialUrl: `https://mtr.example.test/${n}`, format: "ONLINE", regStatus: "OPEN", startsOn: new Date("2027-01-12"), endsOn: new Date("2027-01-14"), regDeadline: new Date("2027-01-10"), description: "An education hackathon.", state: "APPROVED" } });
const zing = (memberId: string, over: Record<string, unknown> = {}) =>
  db.memberZing.create({ data: { memberId, skills: "Python, SQL", tech: "Django", rolesHave: "Backend, Data", rolesLearn: "UI/UX", contribution: "I can build the backend.", city: "Chennai", travel: "NEAR", linkedin: "https://linkedin.com/in/x", github: "https://github.com/x", discord: "x#1", showCard: true, useAnswers: true, ...over } });
const post = async (token: Record<string, string> | null, body: unknown) =>
  POST(new Request("http://localhost/x", { method: "POST", headers: { "content-type": "application/json", ...(token ?? {}) }, body: JSON.stringify(body) }));

beforeEach(async () => {
  await resetData();
  await wipe();
});
afterAll(wipe);

describe("POST /api/mobile/hackathons/requests", () => {
  it("sends the request for a suggested member, who then no longer appears in the picks", async () => {
    const me = await mk("a"), other = await mk("b");
    const e = await ev("one");
    await db.hackathonSave.create({ data: { memberId: me.id, hackathonId: e.id } });
    await zing(me.id, { rolesHave: "Frontend" });
    await zing(other.id, { rolesHave: "Backend, Python", skills: "Python and SQL" });
    const pick = (await mobileTeam(me.id, e.id)).picks[0];
    expect(pick.token).toBeTruthy();
    expect(JSON.stringify(pick)).not.toContain(other.id);
    const r = await post(await bearer(me.id), { hackathonId: e.id, token: pick.token });
    expect(r.status).toBe(201);
    expect(await db.teamRequest.findFirst({ where: { fromId: me.id, toId: other.id, hackathonId: e.id } })).toMatchObject({ state: "PENDING" });
    expect((await mobileTeam(me.id, e.id)).picks).toHaveLength(0);
  });

  it("refuses with a message: bad body, matching off, token not in the matches, hackathon gone, open-request limit", async () => {
    const me = await mk("c"), other = await mk("d");
    const e = await ev("two");
    const t = await bearer(me.id);
    const err = async (body: unknown) => { const r = await post(t, body); return { s: r.status, e: (await r.json()).error as string }; };
    expect(await err({})).toMatchObject({ s: 400, e: "Choose a teammate from your matches" });
    expect(await err({ hackathonId: e.id, token: "x" })).toMatchObject({ s: 403, e: "Turn on team match in your zing profile first." });
    await zing(me.id);
    expect(await err({ hackathonId: e.id, token: "nope" })).toMatchObject({ s: 422, e: "That member is no longer in your matches." });
    expect(await err({ hackathonId: "00000000-0000-4000-8000-000000000000", token: "x" })).toMatchObject({ s: 404, e: "This hackathon is no longer listed." });
    for (let i = 0; i < LIMITS.openRequests; i++) {
      const o = await mk(`o${i}`);
      await db.teamRequest.create({ data: { fromId: me.id, toId: o.id, hackathonId: e.id } });
    }
    expect((await err({ hackathonId: e.id, token: "x" })).s).toBe(429);
    void other;
  });

  it("needs a phone sign-in", async () => {
    expect((await post(null, { hackathonId: "x", token: "y" })).status).toBe(401);
  });
});
