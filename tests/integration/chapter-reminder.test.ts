import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { graceOf } from "@/server/student-sessions";
import { requestStartReminder, sendStartReminders } from "@/server/chapter-reminder";

const ch = (startsOn: string, endsOn: string, over: Record<string, unknown> = {}) => db.chapter.create({ data: { name: "Reminder College", seats: 10, startsOn: new Date(startsOn), endsOn: new Date(endsOn), ...over } });
const member = (chapterId: string, over: Record<string, unknown> = {}) => db.member.create({ data: { name: "Meena R", email: "meena.rem@example.test", emailKey: "meena.rem@example.test", status: "ACTIVE", chapterId, ...over } });

beforeEach(async () => {
  await db.chapterStartReminder.deleteMany();
  await db.member.deleteMany({ where: { emailKey: { endsWith: "rem@example.test" } } });
  await db.chapter.deleteMany({ where: { name: "Reminder College" } });
});

describe("Chapter not active: remind me by email (canvas 06)", () => {
  it("CHR-01 a reminder is saved only while the chapter has not started, and once per student", async () => {
    const c = await ch("2027-01-01", "2027-12-31");
    await member(c.id);
    const now = new Date("2026-12-03T10:00:00Z");
    expect(await requestStartReminder("Meena.Rem@example.test", now)).toBe(true);
    expect(await requestStartReminder("meena.rem@example.test", now)).toBe(true);
    expect(await db.chapterStartReminder.count()).toBe(1);
    expect(await requestStartReminder("nobody@example.test", now)).toBe(false);
    expect(await requestStartReminder(null, now)).toBe(false);
    expect(await requestStartReminder("meena.rem@example.test", new Date("2027-01-02T10:00:00Z"))).toBe(false);
  });
  it("CHR-02 the start-day email goes out once, only after the chapter has started", async () => {
    const c = await ch("2027-01-01", "2027-12-31");
    const m = await member(c.id);
    await db.chapterStartReminder.create({ data: { memberId: m.id } });
    const sent: string[] = [];
    const mail = async (x: { to: { email: string }; subject: string }) => { sent.push(`${x.to.email}|${x.subject}`); return { ok: true } as never; };
    expect((await sendStartReminders({ now: new Date("2026-12-31T10:00:00Z"), mail, origin: "https://one.example.test" })).sent).toBe(0);
    expect((await sendStartReminders({ now: new Date("2027-01-01T04:00:00Z"), mail, origin: "https://one.example.test" })).sent).toBe(1);
    expect((await sendStartReminders({ now: new Date("2027-01-02T04:00:00Z"), mail, origin: "https://one.example.test" })).sent).toBe(0);
    expect(sent).toEqual(["meena.rem@example.test|Reminder College has started on DOS Club ONE"]);
  });
  it("CHR-03 a deactivated student gets no reminder", async () => {
    const c = await ch("2027-01-01", "2027-12-31");
    const m = await member(c.id, { status: "DEACTIVATED" });
    expect(await requestStartReminder(m.email, new Date("2026-12-03T10:00:00Z"))).toBe(false);
  });
});

describe("Grace period card (canvas 06)", () => {
  const base = { kind: "COLLEGE" as const, seats: 10, suspendedAt: null, startsOn: new Date("2026-01-01"), endsOn: new Date("2026-11-14") };
  it("GRC-01 the days left and last day are worked out from the chapter end", () => {
    expect(graceOf(base, Date.parse("2026-11-17T06:00:00Z"))).toEqual({ endedOn: "2026-11-14", daysLeft: 4, until: "2026-11-21", adminEmail: null });
  });
  it("GRC-02 no grace card while active, after the grace, when suspended or for the common chapter", () => {
    expect(graceOf(base, Date.parse("2026-11-10T06:00:00Z"))).toBeNull();
    expect(graceOf(base, Date.parse("2026-11-25T06:00:00Z"))).toBeNull();
    expect(graceOf({ ...base, suspendedAt: new Date() }, Date.parse("2026-11-17T06:00:00Z"))).toBeNull();
    expect(graceOf({ ...base, kind: "COMMON" }, Date.parse("2026-11-17T06:00:00Z"))).toBeNull();
  });
});
