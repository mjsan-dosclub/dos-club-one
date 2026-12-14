import { createHash, randomBytes } from "node:crypto";
import { freeEpisodes } from "./episode-clean";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the My progress design spec (canvas board 1): one fake student of a college chapter with 20 held Fridays,
// as on the board: 16 qualified (certificate), 2 attended not qualified, 2 missed. Prints TOKEN. Env: FX_EMPTY=1 for a student with no sessions yet.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000 + 19_800_000).toISOString().slice(0, 10);

async function main() {
  const db = scriptClient(TEST_DB);
  const email = "ui-progress@example.test";
  await db.certificate.deleteMany({ where: { certificateId: { startsWith: "OSF-UIPR-" } } });
  await db.member.deleteMany({ where: { email } });
  await db.chapter.deleteMany({ where: { name: "Fx Progress College" } });
  const eps = { episode_id: { in: (await db.osfEpisodes.findMany({ where: { title: { startsWith: "Fx Progress " } }, select: { id: true } })).map((e) => e.id) } };
  await db.osfAttendanceParticipants.deleteMany({ where: eps });
  await db.osfEpisodeRegistrations.deleteMany({ where: eps });
  await db.osfEpisodes.deleteMany({ where: { title: { startsWith: "Fx Progress " } } });
  await db.osfStudents.deleteMany({ where: { email } });
  // The specs share one database: episodes other specs left in this student's term would count as held, so free them first (the others set up their own).
  const others = await db.osfEpisodes.findMany({ where: { NOT: { title: { startsWith: "Fx Progress " } }, event_date: { gte: new Date(`${day(-160)}T00:00:00Z`) } }, select: { episode_number: true } });
  await freeEpisodes(db, { numbers: others.flatMap((e) => (e.episode_number === null ? [] : [e.episode_number])) });
  const degree = await db.degree.findFirstOrThrow();
  const department = await db.department.findFirstOrThrow();
  const ch = await db.chapter.create({ data: { kind: "COLLEGE", name: "Fx Progress College", seats: 10, startsOn: new Date(day(-150)), endsOn: new Date(day(214)) } });
  const m = await db.member.create({
    data: { degreeId: degree.id, departmentId: department.id, name: "Meena Ramesh", email, emailKey: email, status: "ACTIVE", registeredAt: new Date(), activatedAt: new Date(`${day(-160)}T06:00:00Z`), mobile: "+919000099002", college: "Fx Progress College", yearOfStudy: "1st year", courseStartYear: 2026, passOutYear: 2030, certificateName: "MEENA RAMESH", chapterId: ch.id },
  });
  if (!process.env.FX_EMPTY) {
    const contact = await db.osfStudents.create({ data: { email, full_name: "Meena Ramesh" } });
    const missed = [5, 12], partial = [9, 17];
    for (let i = 1; i <= 20; i++) {
      const date = day(-7 * (21 - i));
      const e = await db.osfEpisodes.create({ data: { episode_number: 9000 + i, title: `Fx Progress ${i}`, event_date: new Date(`${date}T00:00:00Z`), event_time: "7:00 PM - 8:00 PM" } });
      const reg = await db.osfEpisodeRegistrations.create({ data: { student_id: contact.id, episode_id: e.id } });
      const seconds = missed.includes(i) ? 0 : partial.includes(i) ? 1800 : 3600;
      if (seconds) {
        const start = Date.parse(`${date}T13:30:00Z`);
        await db.osfAttendanceParticipants.create({ data: { id: `fxp-${i}`, registration_id: reg.id, episode_id: e.id, join_time: new Date(start), leave_time: new Date(start + seconds * 1000), duration_seconds: seconds, name: "Meena", email } });
      }
      if (seconds === 3600) await db.certificate.create({ data: { certificateId: `OSF-UIPR-${String(i).padStart(4, "0")}`, memberId: m.id, episodeId: e.id, episodeNumber: 9000 + i, recipientName: "MEENA RAMESH", certificateTitle: `Fx Progress ${i}`, sessionDate: new Date(`${date}T00:00:00Z`), seconds } });
    }
  }
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await db.memberSession.create({ data: { memberId: m.id, id: createHash("sha256").update(token).digest("hex"), createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + 3600_000) } });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\nMEMBER:${m.id}\n`);
}
main();
