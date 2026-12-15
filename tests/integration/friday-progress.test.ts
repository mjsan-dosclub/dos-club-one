import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { resetData } from "../helpers";
import { normaliseEmail } from "@/server/identity/resolve";
import { fridayProgressEnabled, getFridayProgress } from "@/server/friday-progress";

const NOW = new Date("2026-12-09T12:00:00Z");
let chapterId: string;

async function member(email: string, over: Record<string, unknown> = {}) {
  return db.member.create({ data: { name: "Pat Test", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), activatedAt: new Date("2026-07-01T00:00:00Z"), chapterId, ...over } });
}
async function episode(n: number, date: string, over: Record<string, unknown> = {}) {
  return db.osfEpisodes.create({ data: { episode_number: n, title: `Talk ${n}`, event_date: new Date(`${date}T00:00:00Z`), event_time: "7:00 PM - 8:00 PM", ...over } as never });
}
/** The student joined the session for `seconds` (none: registered, never joined). */
async function attend(email: string, ep: { id: number; event_date: Date | null }, seconds: number, cert?: "ISSUED" | "REVOKED", memberId?: string) {
  const c = (await db.osfStudents.findFirst({ where: { email } })) ?? (await db.osfStudents.create({ data: { email, full_name: "Pat" } }));
  const r = await db.osfEpisodeRegistrations.create({ data: { student_id: c.id, episode_id: ep.id } });
  const start = Date.parse(`${ep.event_date!.toISOString().slice(0, 10)}T13:30:00Z`);
  if (seconds) await db.osfAttendanceParticipants.create({ data: { id: `p-${r.id}`, registration_id: r.id, episode_id: ep.id, join_time: new Date(start), leave_time: new Date(start + seconds * 1000), duration_seconds: seconds, name: "Pat", email } });
  if (cert && memberId) await db.certificate.create({ data: { certificateId: `OSF-TEST-${ep.id}-AAAA`, memberId, episodeId: ep.id, episodeNumber: ep.id, recipientName: "PAT", certificateTitle: "t", sessionDate: ep.event_date!, seconds, status: cert, ...(cert === "REVOKED" ? { revokedAt: new Date("2026-09-01T00:00:00Z"), revokedBy: "test", revokedReason: "test" } : {}) } });
}

beforeEach(async () => {
  await resetData();
  for (const t of [db.osfAttendanceParticipants, db.osfEpisodeRegistrations, db.osfAttendanceSyncs, db.osfEpisodes, db.osfStudents]) await (t as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
  await db.certificate.deleteMany(); await db.memberSession.deleteMany(); await db.invite.deleteMany(); await db.identityLink.deleteMany(); await db.emailMessage.deleteMany(); await db.member.deleteMany();
  await db.chapter.deleteMany({ where: { kind: "COLLEGE" } });
  chapterId = (await db.chapter.create({ data: { name: "Window College", seats: 10, startsOn: new Date("2026-07-24"), endsOn: new Date("2027-07-23") } })).id;
});

describe("52 Fridays numbers for one student (DC-254)", () => {
  it("FRG-01 only the student's own 52 weeks count: before the chapter start, after its end, test and archived sessions are left out", async () => {
    const m = await member("pat@college.example.test");
    await episode(1, "2026-07-17"); // before the chapter start
    const a = await episode(2, "2026-07-24");
    await episode(3, "2026-08-21", { is_test: true });
    await episode(4, "2026-08-28", { archived_at: new Date() });
    await episode(5, "2027-07-30"); // after the chapter end
    await attend("pat@college.example.test", a, 2400, "ISSUED", m.id);
    const p = await getFridayProgress(m.id, NOW);
    expect(p.window).toEqual({ start: "2026-07-24", end: "2027-07-23", weeks: 52 });
    expect(p.stats).toMatchObject({ held: 1, attended: 1, qualified: 1, qualifiedPct: 100 });
    expect(p.policyVersion).toBe("friday-v1");
  });

  it("FRG-02 40:00 qualifies, 39:59 attends without qualifying, a revoked certificate stops qualifying, a missed session and an upcoming one are told apart", async () => {
    const m = await member("pat@college.example.test");
    const e1 = await episode(1, "2026-08-07"), e2 = await episode(2, "2026-08-14"), e3 = await episode(3, "2026-08-21"), e4 = await episode(4, "2026-08-28");
    await episode(5, "2026-12-11"); // not held yet
    await attend("pat@college.example.test", e1, 2400, "ISSUED", m.id);
    await attend("pat@college.example.test", e2, 2399);
    await attend("pat@college.example.test", e3, 3000, "REVOKED", m.id);
    await attend("pat@college.example.test", e4, 0);
    const p = await getFridayProgress(m.id, NOW);
    expect(p.stats).toMatchObject({ held: 4, attended: 3, qualified: 1, attendancePct: 75, qualifiedPct: 25, currentStreak: 0, longestStreak: 1 });
    expect(p.weeks.slice(0, 5).map((w) => w.state)).toEqual(["qualified", "attended", "attended", "missed", "upcoming"]);
    expect(p.xp).toMatchObject({ xp: 50, level: 1, xpToNext: 450 });
    expect(p.certificatesIssued).toBe(1);
  });

  it("FRG-03 the grid is always 52 Fridays: padded with upcoming ones", async () => {
    const m = await member("pat@college.example.test");
    await episode(1, "2026-08-07");
    const p = await getFridayProgress(m.id, NOW);
    expect(p.weeks).toHaveLength(52);
    expect(p.weeks[0]).toMatchObject({ state: "missed" });
    expect(p.weeks.slice(1).every((w) => w.state === "upcoming" && w.episodeId === null)).toBe(true);
  });

  it("FRG-04 a student who never registered for anything has no false zeros: held counts are real, nothing attended", async () => {
    const m = await member("pat@college.example.test");
    await episode(1, "2026-08-07");
    await episode(2, "2026-08-14");
    const p = await getFridayProgress(m.id, NOW);
    expect(p.stats).toMatchObject({ held: 2, attended: 0, qualified: 0, attendancePct: 0 });
  });

  it("FRG-05 a student who joined after the chapter started counts from the day they joined; a direct member gets 52 weeks from joining", async () => {
    const late = await member("late@college.example.test", { activatedAt: new Date("2026-08-10T00:00:00Z") });
    await episode(1, "2026-08-07"); // before they joined
    await episode(2, "2026-08-14");
    expect((await getFridayProgress(late.id, NOW)).stats.held).toBe(1);
    const direct = await member("direct@example.test", { chapterId: null, activatedAt: new Date("2026-08-10T00:00:00Z") });
    const d = await getFridayProgress(direct.id, NOW);
    expect(d.window).toEqual({ start: "2026-08-10", end: "2027-08-08", weeks: 52 });
    expect(d.stats.held).toBe(1);
  });

  it("FRG-06 a deactivated student is refused; the feature is off unless ONE_FF_FRIDAYS is on", async () => {
    const m = await member("gone@college.example.test", { status: "DEACTIVATED" });
    await expect(getFridayProgress(m.id, NOW)).rejects.toThrow(/Not allowed/);
    expect(fridayProgressEnabled({})).toBe(false);
    expect(fridayProgressEnabled({ ONE_FF_FRIDAYS: "on" })).toBe(true);
    expect(fridayProgressEnabled({ ONE_FF_FRIDAYS: "true" })).toBe(false);
  });
});
