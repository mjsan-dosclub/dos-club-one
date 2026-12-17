import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { DEMO_EMAIL_PREFIX, DEMO_EVENT_PREFIX, DEMO_VIEWER_EMAIL, seedHackathonDemo } from "../fixtures/hackathon-demo";
import { decideRequest, notifyRequest, reportRequest, myConnections } from "@/server/team";
import { emailAdminsOfReport, remindUnansweredRequests } from "@/server/team-alerts";
import type { EmailMessage } from "@/server/email/send";

// DC-360: a team request tells the person asked, and the sender when it is answered, by bell, instant push and email; a report emails the Super Admins at once.
const wipe = async () => {
  await db.hackathonEvent.deleteMany({ where: { officialUrl: { startsWith: DEMO_EVENT_PREFIX } } });
  await db.member.deleteMany({ where: { OR: [{ emailKey: { startsWith: DEMO_EMAIL_PREFIX } }, { emailKey: DEMO_VIEWER_EMAIL }] } });
};
beforeEach(async () => { await resetData(); await wipe(); });
afterAll(wipe);

const rig = (allow: string[], over: { hour?: number; production?: boolean } = {}) => {
  const mails: EmailMessage[] = [];
  const pushes: string[] = [];
  const hour = over.hour ?? 12; // IST hour; 12:00 IST is 06:30 UTC
  const now = new Date(Date.UTC(2026, 11, 16, hour - 6, 30, 0));
  return {
    mails, pushes,
    deps: {
      mail: async (m: EmailMessage) => { mails.push(m); return { ok: true as const, provider: "ses" as const, id: `id-${mails.length}-${Math.random().toString(36).slice(2)}` }; },
      send: async (_s: unknown, payload: string) => { pushes.push(payload); },
      flags: { environment: over.production ? ("production" as const) : ("development" as const), production: !!over.production, zoomTestAllowlist: allow },
      now, origin: "https://one.example.test",
    },
  };
};
const subscribe = (memberId: string) => db.memberPushSubscription.create({ data: { memberId, endpoint: `https://push.example.test/${memberId}`, p256dh: "p", auth: "a" } });
const ask = async (s: Awaited<ReturnType<typeof seedHackathonDemo>>) => {
  const ev = await db.hackathonEvent.findFirstOrThrow({ where: { officialUrl: { startsWith: DEMO_EVENT_PREFIX } } });
  const from = s.peopleIds[13]!;
  const r = await db.teamRequest.create({ data: { fromId: from, toId: s.viewerId, hackathonId: ev.id, role: "Frontend" } });
  return { r, ev, from };
};
const emailOf = async (id: string) => (await db.member.findUniqueOrThrow({ where: { id } })).email;

describe("team request alerts", () => {
  it("TRN-02 a new request sends the person asked a push and an email, with no name, and not twice", async () => {
    const s = await seedHackathonDemo(db as never);
    await db.nudge.deleteMany({});
    const { r, ev, from } = await ask(s);
    await subscribe(s.viewerId);
    const t = rig([await emailOf(s.viewerId)]);
    await notifyRequest(r.id, t.deps);
    await notifyRequest(r.id, t.deps);
    expect(t.mails).toHaveLength(1);
    expect(t.mails[0]!.to.email).toBe(await emailOf(s.viewerId));
    expect(t.mails[0]!.subject).toBe(`A teammate request is waiting for ${ev.title}`);
    expect(t.mails[0]!.text + t.mails[0]!.html).toContain("https://one.example.test/zing/connect");
    const sender = await db.member.findUniqueOrThrow({ where: { id: from }, include: { zing: true } });
    expect(t.mails[0]!.text + t.mails[0]!.html).not.toContain(sender.name);
    expect(t.mails[0]!.text + t.mails[0]!.html).not.toContain(sender.zing!.linkedin!);
    expect(t.pushes).toHaveLength(1);
    expect(JSON.parse(t.pushes[0]!)).toMatchObject({ title: "A teammate request is waiting", url: "/zing/connect" });
    expect((await db.nudge.findFirstOrThrow({ where: { key: `team-request:${r.id}` } })).pushedAt).not.toBeNull();
  });

  it("TRN-03 the Intro requests switch off stops push and email, quiet hours hold the push for the morning, the third push of a day waits", async () => {
    const s = await seedHackathonDemo(db as never);
    await db.nudge.deleteMany({});
    await subscribe(s.viewerId);
    const { r } = await ask(s);
    const email = await emailOf(s.viewerId);
    await db.memberZing.update({ where: { memberId: s.viewerId }, data: { alertRequests: false } });
    const off = rig([email]);
    await notifyRequest(r.id, off.deps);
    expect(off.mails).toHaveLength(0);
    expect(off.pushes).toHaveLength(0);
    expect(await db.nudge.count({ where: { key: `team-request:${r.id}` } })).toBe(1); // the bell still has it
    await db.nudge.deleteMany({}); await db.memberZing.update({ where: { memberId: s.viewerId }, data: { alertRequests: true } });
    const night = rig([email], { hour: 23 });
    await notifyRequest(r.id, night.deps);
    expect(night.pushes).toHaveLength(0);
    expect(night.mails).toHaveLength(1); // email is not held back
    expect((await db.nudge.findFirstOrThrow({ where: { key: `team-request:${r.id}` } })).pushedAt).toBeNull(); // the 09:00 batch sends it
    // cap: two pushes already went out today
    await db.nudge.deleteMany({});
    for (const k of ["a", "b"]) await db.nudge.create({ data: { memberId: s.viewerId, kind: "TEAM_REPLY", key: `x${k}`, title: "t", body: "b", href: "/zing/connect", pushedAt: rig([]).deps.now } });
    const day = rig([email]);
    await notifyRequest(r.id, day.deps);
    expect(day.pushes).toHaveLength(0);
    expect(day.mails).toHaveLength(1);
  });

  it("TRN-04 accepted emails the sender without any contact details; declined sends push but no email", async () => {
    const s = await seedHackathonDemo(db as never);
    await db.nudge.deleteMany({});
    const c = await myConnections(s.viewerId);
    const [r1, r2] = [c.received[0]!, c.received[1]!];
    const f1 = (await db.teamRequest.findUniqueOrThrow({ where: { id: r1.id } })).fromId;
    const f2 = (await db.teamRequest.findUniqueOrThrow({ where: { id: r2.id } })).fromId;
    await subscribe(f1); await subscribe(f2);
    const t = rig([await emailOf(f1), await emailOf(f2)]);
    await decideRequest(s.viewerId, r1.id, "accept", t.deps);
    await decideRequest(s.viewerId, r2.id, "decline", t.deps);
    expect(t.mails).toHaveLength(1);
    expect(t.mails[0]!.to.email).toBe(await emailOf(f1));
    expect(t.mails[0]!.subject).toBe("Your team request was accepted");
    const other = await db.memberZing.findUniqueOrThrow({ where: { memberId: s.viewerId } });
    expect(t.mails[0]!.text + t.mails[0]!.html).not.toContain(other.linkedin!);
    expect(t.mails[0]!.text + t.mails[0]!.html).not.toContain(other.github!);
    expect(t.pushes).toHaveLength(2);
  });

  it("TRN-05 an unanswered request gets one reminder email after 48 hours and no more", async () => {
    const s = await seedHackathonDemo(db as never);
    await db.nudge.deleteMany({});
    const { r } = await ask(s);
    const t = rig([await emailOf(s.viewerId)]);
    expect(await remindUnansweredRequests(t.deps)).toBe(0);
    await db.teamRequest.update({ where: { id: r.id }, data: { createdAt: new Date(t.deps.now.getTime() - 49 * 3_600_000) } });
    await db.teamRequest.updateMany({ where: { id: { not: r.id }, toId: s.viewerId }, data: { state: "DECLINED" } });
    expect(await remindUnansweredRequests(t.deps)).toBe(1);
    expect(await remindUnansweredRequests(t.deps)).toBe(0);
    expect(t.mails).toHaveLength(1);
    expect(t.mails[0]!.subject).toMatch(/^Reminder: a teammate request is waiting for /);
  });

  it("TRN-06 nothing goes to an @example.test address even on the live site", async () => {
    const s = await seedHackathonDemo(db as never);
    const { r } = await ask(s);
    const t = rig([], { production: true });
    await notifyRequest(r.id, t.deps);
    expect(t.mails).toHaveLength(0);
  });

  it("TRN-07 a report emails every active Super Admin at once, naming the report and reason but no member", async () => {
    const s = await seedHackathonDemo(db as never);
    const { admin: a } = await makeAdmin("SUPER_ADMIN", { email: "boss1@descienceosclub.test" });
    const { admin: b } = await makeAdmin("SUPER_ADMIN", { email: "boss2@descienceosclub.test" });
    await db.adminUser.update({ where: { id: b.id }, data: { isActive: false } });
    const { r } = await ask(s);
    const t = rig(["boss1@descienceosclub.test", "boss2@descienceosclub.test"]);
    await reportRequest(s.viewerId, { requestId: r.id, reason: "SPAM" }, t.deps);
    expect(t.mails).toHaveLength(1);
    expect(t.mails[0]!.to.email).toBe(a.email);
    expect(t.mails[0]!.subject).toMatch(/^Member report R-\d{4} needs review$/);
    expect(t.mails[0]!.text).toContain("https://one.example.test/hackathons/reports?id=");
    const people = await db.member.findMany({ select: { name: true } });
    for (const p of people) expect(t.mails[0]!.text).not.toContain(p.name);
    expect(emailAdminsOfReport).toBeTypeOf("function");
  });
});
