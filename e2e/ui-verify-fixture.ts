import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the verify-page design spec (board 59): one fake episode and one issued certificate with a fixed id. Fake data only.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const ID = "OSF-7K4Q-9M2X-TD6B";

async function main() {
  const db = scriptClient(TEST_DB);
  await db.certificate.deleteMany({ where: { certificateId: ID } });
  await db.osfEpisodes.deleteMany({ where: { episode_number: 9021 } });
  const email = "ui-verify@example.test";
  await db.member.deleteMany({ where: { emailKey: email } });
  const member = await db.member.create({ data: { name: "Meena Ramesh", email, emailKey: email, status: "ACTIVE" } });
  const ep = await db.osfEpisodes.create({ data: { episode_number: 9021, title: "Your First Open Source Contribution", event_date: new Date("2026-12-04T00:00:00Z"), event_time: "7:00 PM - 8:00 PM", presenter_name: "Sample Speaker", presenter_designation: "Software Engineer · Sample Company", event_mode: "Online" } });
  await db.certificate.create({ data: { certificateId: ID, kind: "PARTICIPATION", memberId: member.id, status: "ISSUED", episodeId: ep.id, episodeNumber: 9021, recipientName: "Meena Ramesh", certificateTitle: "Open Source Friday Participation Certificate", sessionDate: new Date("2026-12-04T00:00:00Z"), seconds: 3000, issuedAt: new Date("2026-12-05T06:00:00Z") } });
  await db.$disconnect();
  process.stdout.write(`ID:${ID}\nTOKEN:none\n`);
}
main();
