import { createHash, randomBytes } from "node:crypto";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the College design specs: one College admin with a signed-in session, a chapter, a few fake students and sessions. Prints TOKEN:<admin session token>.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function main() {
  const db = scriptClient(TEST_DB);
  const email = "ui-college-admin@example.test";
  await db.session.deleteMany({ where: { admin: { email } } });
  await db.adminUser.deleteMany({ where: { email } });
  await db.invite.deleteMany({ where: { member: { email: { endsWith: "@ui-import.example.test" } } } }); // students the import spec adds
  await db.member.deleteMany({ where: { email: { endsWith: "@ui-import.example.test" } } });
  await db.member.deleteMany({ where: { email: { endsWith: "@ui-college.example.test" } } });
  await db.chapter.deleteMany({ where: { name: "UI Sample College of Engineering" } });
  // BANNER_DAYS (e2e): the chapter ends that many days from today (negative: ended), for the chapter end banner.
  const days = process.env.BANNER_DAYS;
  const today = new Date(`${new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })}T00:00:00Z`);
  const endsOn = days == null ? new Date("2027-10-30") : new Date(today.getTime() + Number(days) * 86_400_000);
  const startsOn = days == null ? new Date("2026-11-01") : new Date(endsOn.getTime() - 364 * 86_400_000);
  // IMPORT_FREE (e2e): the chapter has exactly that many free seats (6 seats are in use), for the import board.
  const seats = process.env.IMPORT_FREE == null ? 75 : 6 + Number(process.env.IMPORT_FREE);
  const chapter = await db.chapter.create({ data: { name: "UI Sample College of Engineering", seats, startsOn, endsOn, adminName: "Dr. Sample", adminEmail: email } });
  const admin = await db.adminUser.create({ data: { email, name: "Dr. Sample", role: "COLLEGE_ADMIN", passwordHash: "x", totpEnabled: true } });
  await db.chapterAdmin.create({ data: { adminUserId: admin.id, chapterId: chapter.id } });
  const people: [string, string, "ACTIVE" | "INVITED" | "DEACTIVATED", string][] = [["Meena Ramesh", "meena.r", "ACTIVE", "3rd year"], ["Arun K.", "arun.k", "ACTIVE", "2nd year"], ["Divya S.", "divya.s", "ACTIVE", "3rd year"], ["Karthik P.", "karthik.p", "INVITED", "4th year"], ["Sana M.", "sana.m", "ACTIVE", "1st year"], ["Rohit V.", "rohit.v", "ACTIVE", "2nd year"], ["Priya N.", "priya.n", "DEACTIVATED", "3rd year"]];
  const old = await db.osfEpisodes.findMany({ where: { title: { in: ["Git workflows", "Testing basics", "Reading real code", "Pull request reviews"] } }, select: { id: true } });
  const oldIds = old.map((e) => e.id);
  await db.osfAttendanceParticipants.deleteMany({ where: { episode_id: { in: oldIds } } });
  await db.osfEpisodeRegistrations.deleteMany({ where: { episode_id: { in: oldIds } } });
  await db.osfAttendanceSyncs.deleteMany({ where: { episode_id: { in: oldIds } } });
  await db.osfEpisodes.deleteMany({ where: { id: { in: oldIds } } });
  const eps: number[] = [];
  for (const [i, d] of ["2026-11-13", "2026-11-20", "2026-11-27"].entries()) {
    const e = await db.osfEpisodes.create({ data: { episode_number: 9918 + i, title: ["Git workflows", "Testing basics", "Reading real code"][i]!, event_date: new Date(`${d}T00:00:00Z`), event_time: "7:00 PM - 8:00 PM" } });
    if (i > 0) await db.osfAttendanceSyncs.upsert({ where: { episode_id: e.id }, update: {}, create: { episode_id: e.id, meeting_uuid: `ui-${i}`, source: "test", report_complete: true } });
    eps.push(e.id);
  }
  await db.osfEpisodes.create({ data: { episode_number: 9921, title: "Pull request reviews", event_date: new Date("2099-12-04T00:00:00Z"), event_time: "7:00 PM - 8:00 PM" } });
  for (const [i, [name, local, status, year]] of people.entries()) {
    const mail = `${local}@ui-college.example.test`;
    const m = await db.member.create({ data: { name, email: mail, emailKey: mail, status, yearOfStudy: year, chapterId: chapter.id, activatedAt: status === "INVITED" ? null : new Date("2026-11-04"), registeredAt: new Date(), deactivatedAt: status === "DEACTIVATED" ? new Date("2026-12-01") : null } });
    if (status === "INVITED") continue;
    const c = await db.osfStudents.upsert({ where: { email: mail }, update: {}, create: { email: mail, full_name: name } });
    for (const [k, id] of eps.entries()) {
      const r = await db.osfEpisodeRegistrations.create({ data: { student_id: c.id, episode_id: id } });
      const mins = [52, 24, 0][(i + k) % 3]!;
      if (mins && k > 0) await db.osfAttendanceParticipants.create({ data: { id: `ui-${r.id}`, registration_id: r.id, episode_id: id, join_time: new Date("2026-11-20T13:30:00Z"), leave_time: new Date(Date.parse("2026-11-20T13:30:00Z") + mins * 60000), duration_seconds: mins * 60, name, email: mail } });
    }
  }
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await db.session.create({ data: { id: createHash("sha256").update(token).digest("hex"), adminId: admin.id, mfaPassed: true, createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + 3600_000) } });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
