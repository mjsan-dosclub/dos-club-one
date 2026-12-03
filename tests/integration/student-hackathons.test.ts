import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { ahaPicks, getZing, saveZing, savedHackathons, setAlert, toggleSave } from "@/server/zing";
import { decideRequest, myConnections, reportRequest, sendRequest, teamMatches } from "@/server/team";
import { addInterest, interestMaster, mergeInterest, renameInterest, resolveScraperTag, setInterestActive } from "@/server/interest-master";
import { decideReport, getReport, listReports, reportHackathons } from "@/server/member-reports";
import type { SessionAdmin } from "@/server/auth/session";
import { makeAdmin, resetData } from "../helpers";

const sess = (a: { id: string; email: string; name: string }, role: "SUPER_ADMIN" | "COLLEGE_ADMIN" = "SUPER_ADMIN"): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role, totpEnabled: true, canExport: false });
const links = { linkedin: "https://linkedin.com/in/x", github: "https://github.com/x", discord: "user_x" };
let a: SessionAdmin;
let n = 0;
const member = async (zing: Record<string, unknown> | null = {}) => {
  n++;
  const m = await db.member.create({ data: { name: `Student ${n}`, email: `s${n}@example.test`, emailKey: `s${n}@example.test`, status: "ACTIVE", college: `College ${n}` } });
  if (zing) await saveZing(m.id, { useAnswers: "on", showCard: "on", ...links, rolesHave: "Frontend, Presenter", skills: "React, Figma", ...zing });
  return m;
};
const interest = async (name: string) => (await db.interest.findFirstOrThrow({ where: { name } })).id;
const hack = (over: Record<string, unknown> = {}) => db.hackathonEvent.create({ data: { title: "Education hack", organizer: "Org", officialUrl: `https://h.example.test/${Math.random()}`, format: "ONLINE", regStatus: "OPEN", startsOn: new Date("2027-02-01"), endsOn: new Date("2027-02-03"), state: "APPROVED", ...over } as never });

beforeEach(async () => {
  await resetData();
  await db.hackathonEvent.deleteMany();
  await db.member.deleteMany();
  await db.scraperTag.deleteMany();
  await db.memberReport.deleteMany();
  await db.adminNotification.deleteMany();
  a = sess((await makeAdmin("SUPER_ADMIN")).admin);
});

describe("Student Hackathons (canvas 69 to 76, DC-098 to DC-110)", () => {
  it("HK3-01 the confirmed interest lists are seeded", async () => {
    const g = await db.interest.groupBy({ by: ["group"], _count: { _all: true } });
    expect(Object.fromEntries(g.map((x) => [x.group, x._count._all]))).toEqual({ THEME: 8, TECH: 9, FORMAT: 3, LEVEL: 1 });
  });
  it("HK3-02 matching needs LinkedIn, GitHub and Discord; links are checked", async () => {
    const m = await member(null);
    await expect(saveZing(m.id, { showCard: "on", useAnswers: "on", linkedin: "https://linkedin.com/in/x" })).rejects.toMatchObject({ status: 422 });
    await expect(saveZing(m.id, { linkedin: "https://evil.example/x" })).rejects.toMatchObject({ status: 422 });
    await expect(saveZing(m.id, { contribution: "short" })).rejects.toMatchObject({ status: 422 });
    await saveZing(m.id, { interestIds: [await interest("Education")] });
    expect((await getZing(m.id)).interestIds).toHaveLength(1);
  });
  it("HK3-03 Aha picks rank by interests, say why, hide unreviewed and ended events", async () => {
    const m = await member(null);
    await saveZing(m.id, { interestIds: [await interest("Education"), await interest("Beginner-friendly")] });
    await hack({ title: "Education beginner hack" });
    await hack({ title: "Education pending", state: "NEEDS_REVIEW" });
    await hack({ title: "Education old", endsOn: new Date("2020-01-02"), startsOn: new Date("2020-01-01") });
    await hack({ title: "Cooking contest" });
    const picks = await ahaPicks(m.id);
    expect(picks.map((p) => p.title)).toEqual(["Education beginner hack"]);
    expect(picks[0]!.reasons.length).toBeGreaterThan(1);
    expect(await ahaPicks((await member(null)).id)).toEqual([]);
  });
  it("HK3-04 save and unsave a hackathon; alerts switch", async () => {
    const m = await member(null);
    const h = await hack();
    await toggleSave(m.id, h.id, true);
    expect((await savedHackathons(m.id)).map((c) => c.id)).toEqual([h.id]);
    await toggleSave(m.id, h.id, false);
    expect(await savedHackathons(m.id)).toEqual([]);
    await setAlert(m.id, "alertWeekly", true);
    expect((await getZing(m.id)).zing?.alertWeekly).toBe(true);
    await expect(setAlert(m.id, "nope", true)).rejects.toMatchObject({ status: 422 });
  });
  it("HK3-05 team match: off unless consented, masked, never self, and only on-card members can be asked", async () => {
    const h = await hack();
    const me = await member({ rolesHave: "Backend", rolesLearn: "UI/UX" });
    const off = await member(null);
    expect((await teamMatches(off.id, h.id)).off).toBe(true);
    const other = await member({ rolesHave: "UI/UX, Presenter" });
    await member({ showCard: "", rolesHave: "UI/UX" }); // card off: invisible
    const r = await teamMatches(me.id, h.id);
    expect(r.total).toBe(1);
    expect(JSON.stringify(r)).not.toContain(other.name);
    expect(JSON.stringify(r)).not.toContain(other.id);
    await expect(sendRequest(me.id, h.id, "not-a-token")).rejects.toMatchObject({ status: 422 });
    await sendRequest(me.id, h.id, r.picks[0]!.token);
    expect((await teamMatches(me.id, h.id)).total).toBe(0); // already asked
  });
  it("HK3-06 accept shows name, college, LinkedIn, GitHub, Discord to both; never phone or email", async () => {
    const h = await hack();
    const me = await member({ rolesHave: "Backend", rolesLearn: "UI/UX" });
    const other = await member({ rolesHave: "UI/UX" });
    await sendRequest(me.id, h.id, (await teamMatches(me.id, h.id)).picks[0]!.token);
    const before = await myConnections(other.id);
    expect(before.received).toHaveLength(1);
    expect(JSON.stringify(before)).not.toContain(me.name);
    await decideRequest(other.id, before.received[0]!.id, "accept");
    for (const [viewer, who] of [[me.id, other], [other.id, me]] as const) {
      const c = (await myConnections(viewer)).connected[0]!;
      expect(c).toMatchObject({ name: who.name, college: who.college, github: links.github });
      expect(JSON.stringify(c)).not.toContain("example.test");
    }
  });
  it("HK3-07 limits: 3 open requests, 5 a day, only the receiver decides", async () => {
    const me = await member({ rolesHave: "Backend", rolesLearn: "UI/UX" });
    for (let i = 0; i < 6; i++) await member({ rolesHave: "UI/UX" });
    const hs = [await hack(), await hack(), await hack(), await hack()];
    for (let i = 0; i < 3; i++) await sendRequest(me.id, hs[i]!.id, (await teamMatches(me.id, hs[i]!.id)).picks[0]!.token);
    await expect(sendRequest(me.id, hs[3]!.id, (await teamMatches(me.id, hs[3]!.id)).picks[0]!.token)).rejects.toMatchObject({ status: 429 });
    const first = await db.teamRequest.findFirstOrThrow({ where: { fromId: me.id } });
    await expect(decideRequest(me.id, first.id, "accept")).rejects.toMatchObject({ status: 404 });
    await db.teamRequest.updateMany({ data: { state: "DECLINED" } }); // none open now, but five were sent today
    const extra = [await member(null), await member(null)];
    await db.teamRequest.createMany({ data: extra.map((x) => ({ fromId: me.id, toId: x.id, hackathonId: hs[3]!.id, state: "DECLINED" })) });
    const token = (await teamMatches(me.id, hs[3]!.id)).picks[0]!.token;
    await expect(sendRequest(me.id, hs[3]!.id, token)).rejects.toThrow(/5 requests a day/);
  });
  it("HK3-08 unanswered requests expire after 7 days; Not now cannot be asked again for that event", async () => {
    const h = await hack();
    const me = await member({ rolesHave: "Backend", rolesLearn: "UI/UX" });
    const other = await member({ rolesHave: "UI/UX" });
    await sendRequest(me.id, h.id, (await teamMatches(me.id, h.id)).picks[0]!.token);
    await db.teamRequest.updateMany({ data: { createdAt: new Date(Date.now() - 8 * 86_400_000) } });
    expect((await myConnections(other.id)).received).toHaveLength(0);
    expect((await db.teamRequest.findFirstOrThrow()).state).toBe("EXPIRED");
    await db.teamRequest.deleteMany();
    await sendRequest(me.id, h.id, (await teamMatches(me.id, h.id)).picks[0]!.token);
    await decideRequest(other.id, (await myConnections(other.id)).received[0]!.id, "decline");
    expect((await teamMatches(me.id, h.id)).total).toBe(0);
  });
  it("HK3-09 block hides both members from each other", async () => {
    const h = await hack(), h2 = await hack();
    const me = await member({ rolesHave: "Backend", rolesLearn: "UI/UX" });
    const other = await member({ rolesHave: "UI/UX" });
    await sendRequest(me.id, h.id, (await teamMatches(me.id, h.id)).picks[0]!.token);
    await decideRequest(other.id, (await myConnections(other.id)).received[0]!.id, "block");
    expect((await teamMatches(me.id, h2.id)).total).toBe(0);
    expect((await teamMatches(other.id, h2.id)).total).toBe(0);
  });
  it("HK3-10 report: blocks, ends the request, and a Super Admin decides with a required note and audit", async () => {
    const h = await hack();
    const me = await member({ rolesHave: "Backend", rolesLearn: "UI/UX" });
    const other = await member({ rolesHave: "UI/UX" });
    await sendRequest(me.id, h.id, (await teamMatches(me.id, h.id)).picks[0]!.token);
    await reportRequest(other.id, { requestId: (await db.teamRequest.findFirstOrThrow()).id, reason: "SPAM" });
    expect(await db.adminNotification.findMany({ where: { adminId: a.id } })).toEqual([expect.objectContaining({ type: "MEMBER_REPORT", needsAction: true, doneAt: null })]);
    expect((await listReports(a))[0]).toMatchObject({ state: "NEW", reasonLabel: "Spam or off-topic message" });
    const rep = await db.memberReport.findFirstOrThrow();
    expect((await getReport(a, rep.id)).state).toBe("IN_REVIEW");
    await expect(decideReport(a, rep.id, { decision: "REMOVE", note: "" })).rejects.toMatchObject({ status: 422 });
    await expect(decideReport(sess((await makeAdmin("COLLEGE_ADMIN")).admin, "COLLEGE_ADMIN"), rep.id, { decision: "REMOVE", note: "checked" })).rejects.toMatchObject({ status: 403 });
    await decideReport(a, rep.id, { decision: "REMOVE", note: "Checked the message; repeated." });
    expect((await db.memberZing.findUniqueOrThrow({ where: { memberId: me.id } })).removedAt).not.toBeNull();
    expect((await teamMatches(me.id, h.id)).off).toBe(true);
    expect((await db.adminNotification.findFirstOrThrow({ where: { adminId: a.id } })).doneAt).not.toBeNull(); // reviewed: no longer needs action
    expect(await db.auditLog.count({ where: { entityId: rep.id, action: { in: ["report.open", "report.remove"] } } })).toBe(2);
    await expect(decideReport(a, rep.id, { decision: "DISMISS", note: "again" })).rejects.toMatchObject({ status: 409 });
  });
  it("HK3-12 report queue filters on the server by status, reason and hackathon", async () => {
    const h = await hack(), h2 = await hack();
    const me = await member({ rolesHave: "Backend", rolesLearn: "UI/UX" });
    const other = await member({ rolesHave: "UI/UX" });
    await sendRequest(me.id, h.id, (await teamMatches(me.id, h.id)).picks[0]!.token);
    await reportRequest(other.id, { requestId: (await db.teamRequest.findFirstOrThrow()).id, reason: "SPAM" });
    expect(await listReports(a, { state: "NEW" })).toHaveLength(1);
    expect(await listReports(a, { state: "RESOLVED" })).toHaveLength(0);
    expect(await listReports(a, { reason: "SPAM" })).toHaveLength(1);
    expect(await listReports(a, { reason: "HARASSMENT" })).toHaveLength(0);
    expect(await listReports(a, { hackathonId: h.id })).toHaveLength(1);
    expect(await listReports(a, { hackathonId: h2.id })).toHaveLength(0);
    expect((await reportHackathons(a)).map((x) => x.id)).toEqual([h.id]);
    await expect(listReports(sess((await makeAdmin("COLLEGE_ADMIN")).admin, "COLLEGE_ADMIN"), {})).rejects.toMatchObject({ status: 403 });
  });
  it("HK3-13 every decision needs a note (Remove, Warn, Dismiss); Warn and Dismiss do not remove the member", async () => {
    const h = await hack();
    const me = await member({ rolesHave: "Backend", rolesLearn: "UI/UX" });
    const other = await member({ rolesHave: "UI/UX" });
    await sendRequest(me.id, h.id, (await teamMatches(me.id, h.id)).picks[0]!.token);
    await reportRequest(other.id, { requestId: (await db.teamRequest.findFirstOrThrow()).id, reason: "HARASSMENT" });
    const rep = await db.memberReport.findFirstOrThrow();
    for (const decision of ["REMOVE", "WARN", "DISMISS"]) await expect(decideReport(a, rep.id, { decision, note: " " })).rejects.toMatchObject({ status: 422 });
    await decideReport(a, rep.id, { decision: "WARN", note: "Spoke to them." });
    expect((await db.memberZing.findUniqueOrThrow({ where: { memberId: me.id } })).removedAt).toBeNull();
    expect(await listReports(a, { state: "RESOLVED" })).toHaveLength(1);
  });
  it("HK3-11 interest master: add, rename, hide keeps followers, merge moves them, scraper tags", async () => {
    await addInterest(a, { group: "THEME", name: "Space tech" });
    await expect(addInterest(a, { group: "THEME", name: "space tech" })).rejects.toMatchObject({ status: 422 });
    const space = (await db.interest.findFirstOrThrow({ where: { name: "Space tech" } })).id;
    const m = await member(null);
    await saveZing(m.id, { interestIds: [space] });
    await renameInterest(a, space, "Space and satellites");
    await setInterestActive(a, space, false);
    await saveZing(m.id, { interestIds: [await interest("Education")] });
    expect((await getZing(m.id)).interestIds).toContain(space); // hidden pick is kept
    await addInterest(a, { group: "THEME", name: "Oceans" });
    const oceans = (await db.interest.findFirstOrThrow({ where: { name: "Oceans" } })).id;
    await mergeInterest(a, space, oceans);
    expect((await getZing(m.id)).interestIds).toContain(oceans);
    await expect(mergeInterest(a, oceans, await interest("Web"))).rejects.toMatchObject({ status: 422 });
    await db.scraperTag.create({ data: { name: "Generative AI", nameKey: "generative ai", hackathons: 4 } });
    expect((await interestMaster(a)).tags).toEqual([expect.objectContaining({ name: "Generative AI", hackathons: 4 })]);
    await resolveScraperTag(a, (await db.scraperTag.findFirstOrThrow()).id, "map", await interest("AI and ML"));
    expect((await interestMaster(a)).tags).toEqual([]);
    expect(await db.auditLog.count({ where: { action: { startsWith: "interest." } } })).toBeGreaterThanOrEqual(4);
  });
});
