import { createHash, randomBytes } from "node:crypto";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by e2e/ui-session.spec.ts: one student with a session token, a finished episode they attended for 52 minutes (recap, lounge, issued certificate), and the id of that episode. Prints JSON.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

async function main() {
  const db = scriptClient(TEST_DB);
  const email = "meena.s@ui-session.example.test";
  const old = await db.osfEpisodes.findMany({ where: { episode_number: 9930 }, select: { id: true } });
  const ids = old.map((e) => e.id);
  await db.certificate.deleteMany({ where: { episodeId: { in: ids } } });
  await db.osfAttendanceParticipants.deleteMany({ where: { episode_id: { in: ids } } });
  await db.osfEpisodeRegistrations.deleteMany({ where: { episode_id: { in: ids } } });
  await db.osfAttendanceSyncs.deleteMany({ where: { episode_id: { in: ids } } });
  await db.osfEpisodes.deleteMany({ where: { id: { in: ids } } });
  await db.member.deleteMany({ where: { email } });
  const degree = await db.degree.findFirstOrThrow();
  const department = await db.department.findFirstOrThrow();
  const member = await db.member.create({ data: { degreeId: degree.id, departmentId: department.id, courseStartYear: 2025, passOutYear: 2029, name: "Meena Ramesh", email, emailKey: email, status: "ACTIVE", activatedAt: new Date("2026-11-04"), registeredAt: new Date(), mobile: "9000011111", college: "Sample College" } });
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  // userAgent is the other device's: the page names it on the takeover dialog.
  await db.memberSession.create({ data: { memberId: member.id, id: sha(token), createdAt: now, lastSeenAt: new Date(now.getTime() - 3 * 60_000), expiresAt: new Date(now.getTime() + 3600_000), userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36" } });
  const ep = await db.osfEpisodes.create({ data: { episode_number: 9930, title: "Reading real code", event_date: new Date("2026-11-27T00:00:00Z"), event_time: "7:00 PM - 8:00 PM", event_mode: "Online", recap: "Short summary of what happened in the session, written by the team after the episode.\n\nA second paragraph of the recap.", lounge_notes: "Notes shared by the team after the session.", recording_url: "https://example.test/recording", materials: [{ title: "Slides", url: "https://example.test/slides" }, { title: "GitHub repo", url: "https://example.test/repo" }], presenter_name: "Speaker Name", presenter_designation: "Designation · Company" } });
  await db.osfAttendanceSyncs.create({ data: { episode_id: ep.id, meeting_uuid: "ui-session", source: "test", report_complete: true } });
  const c = await db.osfStudents.upsert({ where: { email }, update: {}, create: { email, full_name: "Meena Ramesh" } });
  const r = await db.osfEpisodeRegistrations.create({ data: { student_id: c.id, episode_id: ep.id } });
  await db.osfAttendanceParticipants.create({ data: { id: `ui-session-${r.id}`, registration_id: r.id, episode_id: ep.id, join_time: new Date("2026-11-27T13:30:00Z"), leave_time: new Date(Date.parse("2026-11-27T13:30:00Z") + 52 * 60000), duration_seconds: 52 * 60, name: "Meena Ramesh", email } });
  await db.certificate.create({ data: { certificateId: "OSF-UISESS-0001", kind: "PARTICIPATION", memberId: member.id, status: "ISSUED", episodeId: ep.id, episodeNumber: 9930, recipientName: "Meena Ramesh", certificateTitle: "Open Source Friday Participation Certificate", sessionDate: new Date("2026-11-27T00:00:00Z"), seconds: 3120, issuedAt: new Date("2026-11-28T06:00:00Z") } });
  await db.$disconnect();
  process.stdout.write(`FIX:${JSON.stringify({ token, memberId: member.id, episodeId: ep.id })}\n`);
}
main();
