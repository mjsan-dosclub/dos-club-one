import { describe, it, expect, beforeEach, vi } from "vitest";
import { db } from "@/lib/db";
import { resetData, seedMasters, studentInput } from "../helpers";
import { giveBadge, removeBadge, manualBadgesOf } from "@/server/badges";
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
    expect(earned(await shelf())).toEqual(["curious-mind", "emerging-learner", "friday-streak-7", "welcome"]);
    expect(await db.badgeAward.count()).toBe(4);
    const first = await db.badgeAward.findMany({ orderBy: { badgeKey: "asc" } });
    expect(earned(await shelf())).toEqual(["curious-mind", "emerging-learner", "friday-streak-7", "welcome"]);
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
    expect(earned(await shelf())).toEqual(["curious-mind", "friday-streak-7", "welcome"]); // 9 qualified: the streak (9 in a row) and three domains still hold
    const gone = await db.badgeAward.findFirstOrThrow({ where: { badgeKey: "emerging-learner" } });
    expect(gone).toMatchObject({ status: "REVOKED" });
    expect(gone.revokedAt).not.toBeNull();
    expect(gone.revokedReason).toMatch(/no longer met/);
    await cert(eps[0]!, "ISSUED");
    expect(earned(await shelf())).toEqual(["curious-mind", "emerging-learner", "friday-streak-7", "welcome"]);
    expect(await db.badgeAward.findFirstOrThrow({ where: { badgeKey: "emerging-learner" } })).toMatchObject({ id: gone.id, status: "ACTIVE", revokedAt: null, revokedReason: null });
    expect(await db.badgeAward.count()).toBe(4);
  });

  it("BDG-12 an award given by a Super Admin shows as earned; nobody else's awards leak", async () => {
    const other = await db.member.create({ data: { name: "Other", email: "o@example.test", emailKey: "o@example.test", status: "ACTIVE" } });
    await db.badgeAward.create({ data: { memberId, badgeKey: "chapter-ambassador", scope: "manual", policyVersion: "friday-v1" } });
    await db.badgeAward.create({ data: { memberId: other.id, badgeKey: "lead-ambassador", scope: "manual", policyVersion: "friday-v1" } });
    const s = await shelf();
    expect(s.find((b) => b.key === "chapter-ambassador")!.earned).toBe(true);
    expect(s.find((b) => b.key === "lead-ambassador")!.earned).toBe(false);
  });

  it("BDG-13 a Super Admin gives and removes hand-given badges with a reason, audited; Lead needs Chapter first", async () => {
    const sa = { id: "admin-1", role: "SUPER_ADMIN" as const };
    await expect(giveBadge({ id: "a2", role: "ADMIN" as never }, memberId, "chapter-ambassador", "Leads the chapter")).rejects.toMatchObject({ status: 403 });
    await expect(giveBadge(sa, memberId, "emerging-learner", "no")).rejects.toMatchObject({ status: 400 });
    await expect(giveBadge(sa, memberId, "chapter-ambassador", " ")).rejects.toMatchObject({ status: 400 });
    await expect(giveBadge(sa, memberId, "lead-ambassador", "Leads two chapters")).rejects.toMatchObject({ status: 409 });
    const ad = { id: "admin-2", role: "ADMIN" as const }; // an Admin confirms Hackathon Participant only (DC-261)
    await expect(giveBadge(ad, memberId, "hackathon-winner", "Checked")).rejects.toMatchObject({ status: 403 });
    await giveBadge(ad, memberId, "hackathon-participant", "Checked the organiser's page");
    expect((await manualBadgesOf(memberId)).find((b) => b.key === "hackathon-participant")!.held).toBe(true);
    await removeBadge(ad, memberId, "hackathon-participant", "Entered by mistake");
    await expect(removeBadge(ad, memberId, "chapter-ambassador", "x y z")).rejects.toMatchObject({ status: 403 });
    await giveBadge(sa, memberId, "chapter-ambassador", "Leads the chapter");
    await expect(giveBadge(sa, memberId, "chapter-ambassador", "Again")).rejects.toMatchObject({ status: 409 });
    await giveBadge(sa, memberId, "lead-ambassador", "Leads two chapters");
    await expect(removeBadge(sa, memberId, "chapter-ambassador", "Stepped down")).rejects.toMatchObject({ status: 409 });
    await removeBadge(sa, memberId, "lead-ambassador", "Stepped down");
    expect((await manualBadgesOf(memberId)).filter((b) => b.held).map((b) => b.key)).toEqual(["chapter-ambassador"]);
    await giveBadge(sa, memberId, "lead-ambassador", "Back again"); // a removed award is given back, not duplicated
    expect(await db.badgeAward.count({ where: { memberId, badgeKey: "lead-ambassador" } })).toBe(1);
    const log = await db.auditLog.findMany({ where: { entity: "member", entityId: memberId, action: { in: ["BADGE_GIVEN", "BADGE_REMOVED"] } }, orderBy: { createdAt: "asc" } });
    expect(log.map((l) => l.action)).toEqual(["BADGE_GIVEN", "BADGE_REMOVED", "BADGE_GIVEN", "BADGE_GIVEN", "BADGE_REMOVED", "BADGE_GIVEN"]);
    expect(log[0]).toMatchObject({ actorId: "admin-2", reason: "Checked the organiser's page" });
  });

  it("BDG-14 First Step needs a target role and 5 rated skills and adds 50 XP once; a typed hackathon shows to the admin and earns Participant only once confirmed", async () => {
    const m = await seedMasters();
    await db.ontRole.deleteMany({ where: { name: "Badge Test Role" } }); // left by an earlier version of this test
    const role = await db.ontRole.findFirstOrThrow(); // the seeded ontology; this test adds nothing to it
    const st = await db.student.create({ data: { ...studentInput(m, 77), studentCode: "BDG-77" } as never });
    await db.member.update({ where: { id: memberId }, data: { studentId: st.id } });
    const base = (await getFridayProgress(memberId, NOW)).xp.xp;
    expect(earned(await shelf())).not.toContain("first-step");
    const skills = await db.ontSkill.findMany({ take: 5 });
    expect(skills).toHaveLength(5);
    await db.studentSkill.createMany({ data: skills.map((k) => ({ studentId: st.id, skillCode: k.code, selfLevel: 2 })) });
    expect(earned(await shelf())).not.toContain("first-step"); // no target role yet
    await db.student.update({ where: { id: st.id }, data: { targetRoleId: role.id } });
    expect(earned(await shelf())).toContain("first-step");
    expect((await getFridayProgress(memberId, NOW)).xp.xp).toBe(base + 50);
    expect((await getFridayProgress(memberId, NOW)).xp.xp).toBe(base + 50); // not added twice
    await db.studentAccomplishment.create({ data: { studentId: st.id, type: "HACKATHON", title: "Sample Hack 2026" } });
    expect(earned(await shelf())).not.toContain("hackathon-participant"); // typed by the student: not earned until confirmed
    expect((await manualBadgesOf(memberId)).find((b) => b.key === "hackathon-participant")).toMatchObject({ held: false, entries: ["Sample Hack 2026"] });
    await giveBadge({ id: "admin-1", role: "SUPER_ADMIN" }, memberId, "hackathon-participant", "Checked the organiser's page");
    expect(earned(await shelf())).toContain("hackathon-participant");
  });

  it("BDG-15 if the awards table is missing the progress page still gets its badges, unsaved, and the error is logged", async () => {
    const p = await getFridayProgress(memberId, NOW);
    const spy = vi.spyOn(db.badgeAward, "findMany").mockRejectedValue(new Error('relation "one.badge_awards" does not exist'));
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const s = await syncBadges(memberId, p, NOW);
    const logged = err.mock.calls.length;
    spy.mockRestore(); err.mockRestore();
    expect(s).toHaveLength(18);
    expect(earned(s)).toEqual(["curious-mind", "emerging-learner", "friday-streak-7", "welcome"]);
    expect(s.every((b) => b.earnedAt === null)).toBe(true);
    expect(logged).toBeGreaterThan(0);
  });

  it("BDG-16 if the awards table is missing the student pages still load: the hand-given badges show as not given", async () => {
    const spy = vi.spyOn(db.badgeAward, "findMany").mockRejectedValue(new Error('relation "one.badge_awards" does not exist'));
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const rows = await manualBadgesOf(memberId);
    spy.mockRestore(); err.mockRestore();
    expect(rows.map((b) => b.key)).toEqual(["hackathon-participant", "hackathon-winner", "chapter-ambassador", "lead-ambassador"]);
    expect(rows.every((b) => !b.held)).toBe(true);
  });
});
