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
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await db.session.create({ data: { id: createHash("sha256").update(token).digest("hex"), adminId: admin.id, mfaPassed: true, createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + 3600_000) } });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
