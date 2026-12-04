import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Hackathons design specs after e2e/ui-notifications-fixture.ts: gives that fake student interests, a Zing profile and three approved fake hackathons.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function main() {
  const db = scriptClient(TEST_DB);
  const m = await db.member.findFirstOrThrow({ where: { email: "ui-notes@example.test" } });
  const names: [string, string][] = [["THEME", "Education"], ["TECH", "AI and ML"], ["THEME", "Open source"], ["LEVEL", "Beginner-friendly"]];
  const ids: string[] = [];
  for (const [group, name] of names) {
    const nameKey = name.toLowerCase();
    const i = await db.interest.upsert({ where: { group_nameKey: { group, nameKey } }, create: { group, name, nameKey }, update: {} });
    ids.push(i.id);
  }
  await db.memberInterest.deleteMany({ where: { memberId: m.id } });
  await db.memberInterest.createMany({ data: ids.map((interestId) => ({ memberId: m.id, interestId })) });
  await db.memberZing.upsert({ where: { memberId: m.id }, create: { memberId: m.id, city: "Chennai", travel: "NEAR" }, update: { city: "Chennai", travel: "NEAR" } });
  await db.hackathonEvent.deleteMany({ where: { officialUrl: { startsWith: "https://example.test/zing-" } } });
  const base = { organizer: "Sample Organizer", state: "APPROVED", source: "MANUAL", startsOn: new Date("2027-07-01"), endsOn: new Date("2027-07-02"), prizeKind: "NOT_ANNOUNCED" };
  const rows = [["Sample Hackathon One", "ONLINE", "OPEN", "A beginner education hackathon with AI and ML tracks"], ["Sample Hackathon Two", "IN_PERSON", "UPCOMING", "An open source build day"], ["Sample Hackathon Three", "HYBRID", "OPEN", "Education and open source"]] as const;
  for (const [i, [title, format, regStatus, description]] of rows.entries()) {
    const e = await db.hackathonEvent.create({ data: { ...base, title, format, regStatus, description, city: "Chennai", officialUrl: `https://example.test/zing-${i}` } });
    if (i === 0) await db.hackathonSave.upsert({ where: { memberId_hackathonId: { memberId: m.id, hackathonId: e.id } }, create: { memberId: m.id, hackathonId: e.id }, update: {} });
  }
  await db.$disconnect();
}
main();
