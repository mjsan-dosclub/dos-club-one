import { createHash, randomBytes } from "node:crypto";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Super Admin Events design specs (boards 22 to 27d): the e2e Super Admin gets a session, and a few fake sessions
// (two upcoming, three past) with fake registrations exist. Prints TOKEN:<session token>. Fake data only (@example.test).
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const NUMBERS = [9931, 9932, 9920, 9919, 9918];

async function main() {
  const db = scriptClient(TEST_DB);
  const admin = await db.adminUser.findFirstOrThrow({ where: { email: "e2e-super-admin@example.test" } });
  const old = await db.osfEpisodes.findMany({ where: { episode_number: { in: NUMBERS } }, select: { id: true } });
  const ids = old.map((e) => e.id);
  await db.osfAttendanceParticipants.deleteMany({ where: { episode_id: { in: ids } } });
  await db.osfEpisodeRegistrations.deleteMany({ where: { episode_id: { in: ids } } });
  await db.osfAttendanceSyncs.deleteMany({ where: { episode_id: { in: ids } } });
  await db.osfEpisodes.deleteMany({ where: { id: { in: ids } } });
  const day = (n: number) => new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z").getTime() + n * 86_400_000;
  const mk = (n: number, title: string, when: number, extra: Record<string, unknown> = {}) =>
    db.osfEpisodes.create({ data: { episode_number: n, title, event_date: new Date(when), event_time: "7:00 PM - 8:00 PM", presenter_name: "Sample Speaker", event_mode: "Online", ...extra } });
  const up1 = await mk(9931, "Your First Open Source Contribution", day(7), { is_test: true, is_silent: true });
  await mk(9932, "Reading real code, part 2", day(14), { is_active: false, is_silent: true });
  const p20 = await mk(9920, "Reading real code", new Date("2026-11-14").getTime());
  await mk(9919, "Git beyond commit", new Date("2026-11-14").getTime(), { archived_at: new Date("2026-11-20") });
  const p18 = await mk(9918, "Test event", new Date("2026-11-14").getTime(), { is_test: true });
  for (const [ep, names] of [[up1, ["A", "B", "C"]], [p20, ["A", "B", "C", "D", "E"]], [p18, ["A", "B"]]] as const) {
    for (const n of names) {
      const email = `student.${n.toLowerCase()}@ui-events.example.test`;
      const c = await db.osfStudents.upsert({ where: { email }, update: {}, create: { email, full_name: `Student ${n}`, college: "Sample College" } });
      const reg = await db.osfEpisodeRegistrations.create({ data: { student_id: c.id, episode_id: ep.id } });
      if (ep === up1) await db.osfZoomRegistrationJobs.create({ data: { registration_id: reg.id, meeting_id: "99999999999", invitation_status: "failed", next_attempt_at: new Date("2099-01-01") } });
    }
  }
  await db.osfAttendanceSyncs.create({ data: { episode_id: p20.id, meeting_uuid: "ui-events-20", source: "test", report_complete: true } });
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await db.session.create({ data: { id: createHash("sha256").update(token).digest("hex"), adminId: admin.id, mfaPassed: true, createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + 3600_000) } });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
