import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { mobileConnect, mobileSaved, mobileTeam, mobileZingProfile } from "@/server/mobile/zing-tabs";
import { GET as teamGET } from "@/app/api/mobile/hackathons/team/route";
import { GET as connectGET } from "@/app/api/mobile/hackathons/connect/route";
import { GET as savedGET } from "@/app/api/mobile/hackathons/saved/route";
import { GET as profileGET } from "@/app/api/mobile/hackathons/profile/route";
import { resetData } from "../helpers";

// Boards M19, M21, M22 and M23 (Hackathons), DC-304. Read only: the same rules and wording as the web zing pages.
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const mk = (tag: string) => db.member.create({ data: { name: `Mzt ${tag}`, email: `mzt-${tag}@example.test`, emailKey: `mzt-${tag}@example.test`, status: "ACTIVE", college: "Sample College of Technology" } });
const wipe = async () => {
  await db.hackathonEvent.deleteMany({ where: { officialUrl: { startsWith: "https://mzt.example.test/" } } });
  await db.member.deleteMany({ where: { emailKey: { startsWith: "mzt-" } } });
};
const ev = (n: string, over: Record<string, unknown> = {}) =>
  db.hackathonEvent.create({ data: { title: `Sample Hackathon ${n}`, organizer: "Sample Organizer", officialUrl: `https://mzt.example.test/${n}`, format: "ONLINE", regStatus: "OPEN", startsOn: new Date("2027-01-12"), endsOn: new Date("2027-01-14"), regDeadline: new Date("2027-01-08"), description: "An education hackathon.", state: "APPROVED", ...over } });
const zing = (memberId: string, over: Record<string, unknown> = {}) =>
  db.memberZing.create({ data: { memberId, skills: "Python, SQL", tech: "Django", rolesHave: "Backend, Data", rolesLearn: "UI/UX", contribution: "I can build the backend.", city: "Chennai", travel: "NEAR", linkedin: "https://linkedin.com/in/x", github: "https://github.com/x", discord: "sample_x", useAnswers: true, showCard: true, ...over } });
const get = (fn: (r: Request) => Promise<Response>, h: Record<string, string> | null, q = "") => fn(new Request(`http://localhost/x${q}`, h ? { headers: h } : undefined));

beforeEach(async () => {
  await resetData();
  await wipe();
});
afterAll(wipe);

describe("mobile hackathons: team, requests, saved and profile", () => {
  it("every route needs a phone sign-in", async () => {
    for (const fn of [teamGET, connectGET, savedGET, profileGET]) expect((await get(fn, null)).status).toBe(401);
  });

  it("team match is off until matching is on, then lists masked picks with no way to identify them", async () => {
    const me = await mk("a");
    const e = await ev("one");
    await db.hackathonSave.create({ data: { memberId: me.id, hackathonId: e.id } });
    expect(await mobileTeam(me.id)).toMatchObject({ event: { id: e.id, title: "Sample Hackathon one", online: true }, off: true, total: 0, picks: [] });
    await zing(me.id, { rolesHave: "Frontend" });
    const other = await mk("b");
    await zing(other.id, { rolesHave: "Backend, Python", skills: "Python and SQL" });
    const d = await mobileTeam(me.id, e.id);
    expect(d.off).toBe(false);
    expect(d.total).toBe(1);
    expect(d.picks[0]).toMatchObject({ label: "Member A1" });
    expect(d.picks[0].canTake).toContain("Backend");
    const text = JSON.stringify(d);
    for (const secret of ["Mzt b", "mzt-b@", "sample_x", "linkedin.com", "github.com", "Sample College", other.id]) expect(text).not.toContain(secret);
    expect(JSON.stringify((await (await get(teamGET, await bearer(me.id), `?h=${e.id}`)).json()))).toContain("Member A1");
  });

  it("team match has no event when nothing is saved or picked, and ignores a bad event id", async () => {
    const me = await mk("c");
    expect(await mobileTeam(me.id)).toMatchObject({ event: null, picks: [] });
    expect(await mobileTeam(me.id, "not-an-id")).toMatchObject({ event: null });
  });

  it("requests list what was sent, what is waiting and only accepted connections with their links", async () => {
    const me = await mk("d");
    const a = await mk("e");
    const b = await mk("f");
    const e = await ev("two");
    await zing(a.id);
    await zing(b.id);
    await zing(me.id);
    await db.teamRequest.create({ data: { fromId: me.id, toId: a.id, hackathonId: e.id, state: "ACCEPTED" } });
    await db.teamRequest.create({ data: { fromId: b.id, toId: me.id, hackathonId: e.id, role: "Backend", brings: "Python" } });
    const d = await mobileConnect(me.id);
    expect(d.limits).toEqual({ openRequests: 3, perDay: 5, expiryDays: 7 });
    expect(d.connected).toHaveLength(1);
    expect(d.connected[0]).toMatchObject({ name: "Mzt e", college: "Sample College of Technology", linkedin: "https://linkedin.com/in/x", discord: "sample_x" });
    expect(d.received).toHaveLength(1);
    expect(d.received[0]).toMatchObject({ role: "Backend", brings: "Python" });
    expect(JSON.stringify(d.received)).not.toContain("Mzt f");
    expect(d.limitReached).toBe(false);
  });

  it("says the limit is reached at three open requests", async () => {
    const me = await mk("g");
    const e = await ev("three");
    for (const t of ["h", "i", "j"]) {
      const o = await mk(t);
      await db.teamRequest.create({ data: { fromId: me.id, toId: o.id, hackathonId: e.id } });
    }
    const d = await mobileConnect(me.id);
    expect(d).toMatchObject({ limitReached: true, openCount: 3 });
    expect(d.sent).toHaveLength(3);
    expect(d.sent.every((s) => s.pending && /^Member \S{2}$/.test(s.label))).toBe(true);
  });

  it("saved lists bookmarks, followed interests by group and the alert switches with the web defaults", async () => {
    const me = await mk("k");
    const live = await ev("four");
    const done = await ev("five", { startsOn: new Date("2020-01-01"), endsOn: new Date("2020-01-02") });
    await db.hackathonSave.createMany({ data: [{ memberId: me.id, hackathonId: live.id }, { memberId: me.id, hackathonId: done.id }] });
    const theme = await db.interest.upsert({ where: { group_nameKey: { group: "THEME", nameKey: "education" } }, create: { group: "THEME", name: "Education", nameKey: "education" }, update: { active: true } });
    await db.memberInterest.create({ data: { memberId: me.id, interestId: theme.id } });
    const d = await mobileSaved(me.id);
    expect(d.saved.map((s) => [s.title, s.ended]).sort()).toEqual([["Sample Hackathon five", true], ["Sample Hackathon four", false]]);
    expect(d.saved[0]).not.toHaveProperty("bannerUrl");
    expect(d.interests.find((g) => g.group === "THEME")!.items.find((i) => i.name === "Education")!.on).toBe(true);
    expect(d.interests.some((g) => g.group === "LEVEL")).toBe(false);
    expect(d.alerts).toEqual([{ key: "alertNewMatch", on: true }, { key: "alertDeadline", on: true }, { key: "alertRequests", on: true }, { key: "alertWeekly", on: false }, { key: "quietHours", on: true }, { key: "dailyCap", on: true }]);
    await db.memberZing.create({ data: { memberId: me.id, alertWeekly: true, quietHours: false } });
    const d2 = await mobileSaved(me.id);
    expect(d2.alerts.find((a) => a.key === "alertWeekly")!.on).toBe(true);
    expect(d2.alerts.find((a) => a.key === "quietHours")!.on).toBe(false);
  });

  it("profile returns the student's own answers, both consents off by default", async () => {
    const me = await mk("l");
    const empty = await mobileZingProfile(me.id);
    expect(empty).toMatchObject({ skills: "", travel: null, useAnswers: false, showCard: false, linkedin: "" });
    expect(empty.travelOptions.map((t) => t.key)).toEqual(["REMOTE", "NEAR", "ANYWHERE"]);
    await zing(me.id);
    const d = await mobileZingProfile(me.id);
    expect(d).toMatchObject({ skills: "Python, SQL", travel: "NEAR", city: "Chennai", discord: "sample_x", useAnswers: true, showCard: true });
    const res = await get(profileGET, await bearer(me.id));
    expect(res.status).toBe(200);
  });
});
