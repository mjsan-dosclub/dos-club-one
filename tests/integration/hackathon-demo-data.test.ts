import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { decideRequest, myConnections, reportRequest, teamMatches } from "@/server/team";
import { DEMO_EMAIL_PREFIX, DEMO_EVENT_PREFIX, DEMO_VIEWER_EMAIL, seedHackathonDemo } from "../fixtures/hackathon-demo";
import { resetData } from "../helpers";

// The demo data must really behave: the viewer has requests to answer, matches to ask, a connection and reports to review.
const wipe = async () => {
  await db.hackathonEvent.deleteMany({ where: { officialUrl: { startsWith: DEMO_EVENT_PREFIX } } });
  await db.member.deleteMany({ where: { OR: [{ emailKey: { startsWith: DEMO_EMAIL_PREFIX } }, { emailKey: DEMO_VIEWER_EMAIL }] } });
};
const seed = () => seedHackathonDemo(db as never);
beforeEach(async () => {
  await resetData();
  await wipe();
});
afterAll(wipe);

describe("hackathon demo data", () => {
  it("makes the viewer, 15 sample members, 3 approved hackathons and requests in every state", async () => {
    const s = await seed();
    expect(await db.member.count({ where: { emailKey: { startsWith: DEMO_EMAIL_PREFIX } } })).toBe(15);
    expect(await db.hackathonEvent.count({ where: { officialUrl: { startsWith: DEMO_EVENT_PREFIX }, state: "APPROVED" } })).toBe(3);
    const states = (await db.teamRequest.groupBy({ by: ["state"], _count: true, where: { OR: [{ fromId: s.viewerId }, { toId: s.viewerId }] } })).map((g) => [g.state, g._count]).sort();
    expect(states).toEqual([["ACCEPTED", 1], ["CANCELLED", 1], ["DECLINED", 1], ["PENDING", 5]]);
    expect(await db.memberReport.groupBy({ by: ["state"], _count: true }).then((r) => r.map((g) => g.state).sort())).toEqual(["IN_REVIEW", "NEW", "RESOLVED"]);
  });

  it("only uses fake addresses, numbers and links", async () => {
    await seed();
    const members = await db.member.findMany({ where: { OR: [{ emailKey: { startsWith: DEMO_EMAIL_PREFIX } }, { emailKey: DEMO_VIEWER_EMAIL }] }, include: { zing: true } });
    for (const m of members) {
      expect(m.email.endsWith("@example.test")).toBe(true);
      expect(m.mobile).toMatch(/^90000\d{5}$/);
      expect(m.zing?.linkedin).toContain("example.test");
      expect(m.zing?.github).toContain("example.test");
    }
  });

  it("shows the viewer 4 requests to answer, 2 sent (waiting and declined) and one connection with links", async () => {
    const s = await seed();
    const c = await myConnections(s.viewerId);
    expect(c.received).toHaveLength(4);
    expect(c.sent.map((x) => x.state).sort()).toEqual(["DECLINED", "PENDING"]);
    expect(c.connected).toHaveLength(1);
    expect(c.connected[0]).toMatchObject({ name: "Joseph Thomas" });
  });

  it("gives the viewer 3 suggestions for the open hackathon, from members not asked yet", async () => {
    const s = await seed();
    const m = await teamMatches(s.viewerId, s.eventIds.open);
    expect(m.off).toBe(false);
    expect(m.picks).toHaveLength(3);
    expect(m.total).toBeGreaterThanOrEqual(3);
  });

  it("accept, decline, block and report all work on the demo requests", async () => {
    const s = await seed();
    const waiting = async () => (await myConnections(s.viewerId)).received;
    const [a, b, c, d] = await waiting();
    await decideRequest(s.viewerId, a!.id, "accept");
    await decideRequest(s.viewerId, b!.id, "decline");
    await decideRequest(s.viewerId, c!.id, "block");
    expect(await db.memberBlock.count({ where: { blockerId: s.viewerId } })).toBe(1);
    const before = await db.memberReport.count();
    await reportRequest(s.viewerId, { requestId: d!.id, reason: "SPAM" });
    expect(await db.memberReport.count()).toBe(before + 1);
    expect((await myConnections(s.viewerId)).received).toHaveLength(0);
    expect((await myConnections(s.viewerId)).connected).toHaveLength(2);
  });

  it("can be run again without doubling anything", async () => {
    await seed();
    await seed();
    expect(await db.member.count({ where: { emailKey: { startsWith: DEMO_EMAIL_PREFIX } } })).toBe(15);
    expect(await db.hackathonEvent.count({ where: { officialUrl: { startsWith: DEMO_EVENT_PREFIX } } })).toBe(3);
    expect(await db.memberReport.count()).toBe(3);
  });

  it("TRQ-01 the same answer sent twice at once (a double click) counts once, and a second different answer is refused", async () => {
    const s = await seed();
    const c = await myConnections(s.viewerId);
    const [a, b] = c.received;
    const two = await Promise.allSettled([decideRequest(s.viewerId, a!.id, "accept"), decideRequest(s.viewerId, a!.id, "accept")]);
    expect(two.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const mixed = await Promise.allSettled([decideRequest(s.viewerId, b!.id, "accept"), decideRequest(s.viewerId, b!.id, "decline")]);
    expect(mixed.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const row = await db.teamRequest.findUniqueOrThrow({ where: { id: b!.id } });
    expect(["ACCEPTED", "DECLINED"]).toContain(row.state);
  });

  it("TRN-01 a request tells the person asked, a reply tells the sender, and neither names the other; the switch keeps push away but not the bell", async () => {
    const s = await seed();
    const people = s.peopleIds;
    // The viewer answers one of the 4 requests waiting for them: the sender (a sample member) is told, without the viewer's name.
    const c = await myConnections(s.viewerId);
    const rq = c.received[0]!;
    const row = await db.teamRequest.findUniqueOrThrow({ where: { id: rq.id } });
    await decideRequest(s.viewerId, rq.id, "accept");
    const back = await db.nudge.findFirstOrThrow({ where: { memberId: row.fromId, key: `team-reply:${rq.id}` } });
    expect(back.title).toBe("Your team request was accepted");
    expect(back.body).toMatch(/^You can now see their LinkedIn, GitHub and Discord for /);
    expect(back.href).toBe("/zing/connect");
    expect(back.body + back.title).not.toMatch(/Ravi/);
    const c2 = await myConnections(s.viewerId);
    await decideRequest(s.viewerId, c2.received[0]!.id, "decline");
    const dec = await db.nudge.findFirstOrThrow({ where: { key: `team-reply:${c2.received[0]!.id}` } });
    expect(dec.title).toBe("Your team request got a reply");
    expect(dec.body).toBe("They cannot join this time. Your other matches are still open.");
    // A new request tells the person asked.
    const [a, b] = [people[13]!, people[14]!];
    const ev = await db.hackathonEvent.findFirstOrThrow({ where: { officialUrl: { startsWith: DEMO_EVENT_PREFIX } } });
    await db.memberZing.update({ where: { memberId: b }, data: { alertRequests: false } });
    const { notifyRequest } = await import("@/server/team");
    const r1 = await db.teamRequest.create({ data: { fromId: a, toId: s.viewerId, hackathonId: ev.id, role: "Frontend" } });
    await notifyRequest(r1.id);
    const n1 = await db.nudge.findFirstOrThrow({ where: { memberId: s.viewerId, key: `team-request:${r1.id}` } });
    expect(n1.title).toBe("A teammate request is waiting");
    expect(n1.body).toBe(`Someone matched with you wants to team up for ${ev.title}. Open Find your team to answer.`);
    expect(n1.pushedAt).toBeNull(); // push is allowed: it goes out with the daily batch
    const r2 = await db.teamRequest.create({ data: { fromId: a, toId: b, hackathonId: ev.id, role: "Frontend" } });
    await notifyRequest(r2.id);
    const n2 = await db.nudge.findFirstOrThrow({ where: { memberId: b, key: `team-request:${r2.id}` } });
    expect(n2.pushedAt).not.toBeNull(); // the switch is off: it shows in the bell and is never pushed
    await notifyRequest(r2.id); // repeating never makes a second one
    expect(await db.nudge.count({ where: { key: `team-request:${r2.id}` } })).toBe(1);
  });
});
