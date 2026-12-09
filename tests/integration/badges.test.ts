import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { resetData } from "../helpers";
import { normaliseEmail } from "@/server/identity/resolve";
import { getFridayProgress } from "@/server/friday-progress";
import { syncBadges } from "@/server/badges";

const NOW = new Date("2027-03-01T12:00:00Z");
let memberId: string;
const email = "pat@college.example.test";
const eps: { id: number; event_date: Date | null }[] = [];

beforeEach(async () => {
  await resetData();
  for (const t of [db.osfAttendanceParticipants, db.osfEpisodeRegistrations, db.osfAttendanceSyncs, db.osfEpisodes, db.osfStudents]) await (t as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
  await db.badgeAward.deleteMany(); await db.certificate.deleteMany(); await db.memberSession.deleteMany(); await db.invite.deleteMany(); await db.identityLink.deleteMany(); await db.emailMessage.deleteMany(); await db.member.deleteMany();
  await db.chapter.deleteMany({ where: { kind: "COLLEGE" } });
  const ch = await db.chapter.create({ data: { name: "Badge College", seats: 10, startsOn: new Date("2026-07-24"), endsOn: new Date("2027-07-23") } });
  memberId = (await db.member.create({ data: { name: "Pat", email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), activatedAt: new Date("2026-07-01"), chapterId: ch.id } })).id;
  const contact = await db.osfStudents.create({ data: { email, full_name: "Pat" } });
  eps.length = 0;
  for (let i = 0; i < 10; i++) { // ten weekly sessions in three domains, all attended for 40 minutes
    const d = new Date(Date.parse("2026-07-24T00:00:00Z") + i * 7 * 86_400_000);
    const e = await db.osfEpisodes.create({ data: { episode_number: 100 + i, title: `Talk ${i}`, event_date: d, event_time: "7:00 PM - 8:00 PM", domain: ["Web", "Data", "AI"][i % 3] } as never });
    const reg = await db.osfEpisodeRegistrations.create({ data: { student_id: contact.id, episode_id: e.id } });
    const start = Date.parse(`${d.toISOString().slice(0, 10)}T13:30:00Z`);
    await db.osfAttendanceParticipants.create({ data: { id: `bd-${i}`, registration_id: reg.id, episode_id: e.id, join_time: new Date(start), leave_time: new Date(start + 2400_000), duration_seconds: 2400, name: "Pat", email } });
    eps.push(e);
  }
});

const shelf = async () => syncBadges(memberId, await getFridayProgress(memberId, NOW), NOW);
const earned = (s: Awaited<ReturnType<typeof shelf>>) => s.filter((b) => b.earned).map((b) => b.key).sort();

describe("badge awards (DC-254)", () => {
  it("BDG-10 ten qualified Fridays in a row across three domains earn Emerging Learner, the 7-Friday Streak and Curious Mind, once, and a second call changes nothing", async () => {
    expect(earned(await shelf())).toEqual(["curious-mind", "emerging-learner", "friday-streak-7"]);
    expect(await db.badgeAward.count()).toBe(3);
    const first = await db.badgeAward.findMany({ orderBy: { badgeKey: "asc" } });
    expect(earned(await shelf())).toEqual(["curious-mind", "emerging-learner", "friday-streak-7"]);
    expect(await db.badgeAward.findMany({ orderBy: { badgeKey: "asc" } })).toEqual(first);
    expect(first[0]).toMatchObject({ memberId, scope: "window:2026-07-24", status: "ACTIVE", policyVersion: "friday-v1" });
  });

  it("BDG-11 a revoked certificate takes a badge back with a reason, and a restored one gives it back", async () => {
    await shelf();
    const cert = (e: { id: number; event_date: Date | null }, status: "ISSUED" | "REVOKED") => db.certificate.upsert({
      where: { memberId_episodeId_kind: { memberId, episodeId: e.id, kind: "PARTICIPATION" } },
      create: { certificateId: `OSF-BDG-${e.id}`, memberId, episodeId: e.id, episodeNumber: e.id, recipientName: "PAT", certificateTitle: "t", sessionDate: e.event_date!, seconds: 2400, status, ...(status === "REVOKED" ? { revokedAt: new Date(), revokedBy: "t", revokedReason: "t" } : {}) },
      update: { status, ...(status === "REVOKED" ? { revokedAt: new Date(), revokedBy: "t", revokedReason: "t" } : { revokedAt: null, revokedBy: null, revokedReason: null }) },
    });
    await cert(eps[0]!, "REVOKED");
    expect(earned(await shelf())).toEqual(["curious-mind", "friday-streak-7"]); // 9 qualified: the streak (9 in a row) and three domains still hold
    const gone = await db.badgeAward.findFirstOrThrow({ where: { badgeKey: "emerging-learner" } });
    expect(gone).toMatchObject({ status: "REVOKED" });
    expect(gone.revokedAt).not.toBeNull();
    expect(gone.revokedReason).toMatch(/no longer met/);
    await cert(eps[0]!, "ISSUED");
    expect(earned(await shelf())).toEqual(["curious-mind", "emerging-learner", "friday-streak-7"]);
    expect(await db.badgeAward.findFirstOrThrow({ where: { badgeKey: "emerging-learner" } })).toMatchObject({ id: gone.id, status: "ACTIVE", revokedAt: null, revokedReason: null });
    expect(await db.badgeAward.count()).toBe(3);
  });

  it("BDG-12 an award given by a Super Admin shows as earned; nobody else's awards leak", async () => {
    const other = await db.member.create({ data: { name: "Other", email: "o@example.test", emailKey: "o@example.test", status: "ACTIVE" } });
    await db.badgeAward.create({ data: { memberId, badgeKey: "chapter-ambassador", scope: "manual", policyVersion: "friday-v1" } });
    await db.badgeAward.create({ data: { memberId: other.id, badgeKey: "lead-ambassador", scope: "manual", policyVersion: "friday-v1" } });
    const s = await shelf();
    expect(s.find((b) => b.key === "chapter-ambassador")!.earned).toBe(true);
    expect(s.find((b) => b.key === "lead-ambassador")!.earned).toBe(false);
  });
});
