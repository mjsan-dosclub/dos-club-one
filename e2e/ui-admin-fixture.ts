import { createHash, randomBytes } from "node:crypto";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the design specs: gives the e2e Super Admin a signed-in session, adds a few fake hackathons, and prints the session token.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function main() {
  const db = scriptClient(TEST_DB);
  const admin = await db.adminUser.findFirstOrThrow({ where: { email: "e2e-super-admin@example.test" } });
  await db.hackathonEvent.deleteMany({ where: { officialUrl: { startsWith: "https://example.test/ui-" } } });
  const base = { organizer: "Sample Organizer", format: "ONLINE", regStatus: "UPCOMING", startsOn: new Date("2027-07-01"), endsOn: new Date("2027-07-02") };
  for (const [i, [title, state, source]] of ([["Hackonomics 2027", "APPROVED", "MANUAL"], ["Hacksprint 3.0", "APPROVED", "BULK"], ["Hack Nexus 2027", "APPROVED", "BULK"], ["Synapase 3.0", "NEEDS_REVIEW", "BULK"], ["ELUCode 7", "NEEDS_REVIEW", "MANUAL"]] as const).entries()) {
    await db.hackathonEvent.create({ data: { ...base, title, state, source, officialUrl: `https://example.test/ui-${i}`, prizeKind: i === 0 ? "AMOUNT" : "NOT_ANNOUNCED", currency: i === 0 ? "USD" : null, prizeValue: i === 0 ? 20000 : null } });
  }
  await db.adminNotification.deleteMany({ where: { adminId: admin.id, taskKey: { startsWith: "ui-" } } });
  const notes: [string, string, string, boolean, boolean][] = [["MEMBER_REPORT", "Asked for a phone number or photo", "Report R-0412 on Sample Hackathon One needs review", true, false], ["SCRAPED_WAITING", "4 scraped hackathons are waiting", "From Devfolio and Unstop, not yet published", true, false], ["SPEAKER_PITCH", "New speaker pitch received", "A pitch arrived for a future Friday session", false, true]];
  for (const [i, [type, title, body, needsAction, read]] of notes.entries()) await db.adminNotification.create({ data: { adminId: admin.id, type, title, body, href: "/hackathons", needsAction, taskKey: `ui-${i}`, readAt: read ? new Date() : null, createdAt: new Date(Date.now() - (i + 1) * 600_000) } });
  await db.institution.deleteMany({ where: { nameKey: { startsWith: "ui sample" } } });
  for (const [n, c, city, partner] of [["UI Sample College of Technology", "UST", "Chennai", true], ["UI Sample College of Engineering", "USE", "Coimbatore", false]] as const) await db.institution.create({ data: { name: n, nameKey: n.toLowerCase(), shortCode: c, city, state: "Tamil Nadu", isPartner: partner } });
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await db.session.create({ data: { id: createHash("sha256").update(token).digest("hex"), adminId: admin.id, mfaPassed: true, createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + 3600_000) } });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
