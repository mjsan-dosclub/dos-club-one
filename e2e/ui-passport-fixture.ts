import { createHash, randomBytes } from "node:crypto";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by e2e/ui-passport.spec.ts: makes one fake student with two attended sessions and certificates, and prints a session token.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function fixture() {
  const db = scriptClient(TEST_DB);
  const email = "ui-passport@example.test";
  await db.member.deleteMany({ where: { email } });
  const degree = await db.degree.findFirstOrThrow();
  const department = await db.department.findFirstOrThrow();
  const m = await db.member.create({
    data: { degreeId: degree.id, departmentId: department.id, name: "Meena Ramesh", email, emailKey: email, status: "ACTIVE", registeredAt: new Date(), activatedAt: new Date("2026-12-04T00:00:00Z"), mobile: "+919000099001", yearOfStudy: "3rd year", college: "Sample College of Engineering", courseStartYear: 2024, passOutYear: 2028 },
  });
  const contact = await db.osfStudents.create({ data: { email, full_name: "Meena" } });
  for (const [num, title, date] of [[20, "Reading real code", "2026-11-27"], [16, "Open source licences", "2026-10-30"]] as const) {
    const e = await db.osfEpisodes.create({ data: { episode_number: num, title, certificate_title: title, event_date: new Date(`${date}T00:00:00Z`), event_time: "7:00 PM - 8:00 PM", event_mode: "Online", presenter_name: "Sample Speaker", presenter_designation: "Software Engineer", is_active: true } });
    const reg = await db.osfEpisodeRegistrations.create({ data: { student_id: contact.id, episode_id: e.id } });
    const start = Date.parse(`${date}T13:30:00Z`);
    await db.osfAttendanceParticipants.create({ data: { id: `ui${num}${randomBytes(3).toString("hex")}`, episode_id: e.id, registration_id: reg.id, join_time: new Date(start), leave_time: new Date(start + 3000_000), duration_seconds: 3000, name: "Meena", match_method: "email" } as never });
    await db.certificate.create({ data: { certificateId: `OSF-AAAA-BBBB-${String(num).padStart(4, "2")}`, memberId: m.id, episodeId: e.id, episodeNumber: num, recipientName: "MEENA RAMESH", certificateTitle: title, sessionDate: new Date(`${date}T00:00:00Z`), seconds: 3000 } });
  }
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await db.memberSession.create({ data: { memberId: m.id, id: createHash("sha256").update(token).digest("hex"), createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + 3600_000) } });
  await db.$disconnect();
  return token;
}

fixture().then((t) => process.stdout.write(`TOKEN:${t}\n`));
