import { createHash, randomBytes } from "node:crypto";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by e2e/ui-signin.spec.ts: a College chapter, one student who has not finished first-time registration (with a session token), and one invited student (with an invite token). Prints JSON.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

async function main() {
  const db = scriptClient(TEST_DB);
  await db.member.deleteMany({ where: { email: { endsWith: "@ui-signin.example.test" } } });
  await db.chapter.deleteMany({ where: { name: "UI Sign-in College" } });
  const chapter = await db.chapter.create({ data: { name: "UI Sign-in College", seats: 20, startsOn: new Date("2026-11-01"), endsOn: new Date("2027-10-30"), adminName: "Dr. Sample", adminEmail: "admin@ui-signin.example.test" } });
  const first = await db.member.create({ data: { name: "Meena Ramesh", email: "meena.r@ui-signin.example.test", emailKey: "meena.r@ui-signin.example.test", status: "ACTIVE", chapterId: chapter.id, activatedAt: new Date() } });
  const sessionToken = randomBytes(32).toString("base64url");
  const now = new Date();
  await db.memberSession.create({ data: { memberId: first.id, id: sha(sessionToken), createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + 3600_000) } });
  const invited = await db.member.create({ data: { name: "Arun K.", email: "arun.k@ui-signin.example.test", emailKey: "arun.k@ui-signin.example.test", status: "INVITED", chapterId: chapter.id } });
  const inviteToken = randomBytes(32).toString("base64url");
  await db.invite.create({ data: { memberId: invited.id, tokenHash: sha(inviteToken), expiresAt: new Date(now.getTime() + 7 * 864e5) } });
  await db.$disconnect();
  process.stdout.write(`FIX:${JSON.stringify({ sessionToken, inviteToken })}\n`);
}
main();
