import { createHash, randomBytes } from "node:crypto";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the older student flow specs (PRF-16, PRF-08, INT-09): a One member with a complete profile for the given email (an existing fake Student with that email is linked, not duplicated),
// plus a member session. Usage: tsx e2e/ui-student-flow-fixture.ts <email>. Prints TOKEN:<member session token>. Fake data only.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

async function main() {
  const email = process.argv[2]!.toLowerCase();
  const db = scriptClient(TEST_DB);
  const st = await db.student.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
  await db.member.deleteMany({ where: { emailKey: email } });
  const degree = await db.degree.findFirstOrThrow();
  const department = await db.department.findFirstOrThrow();
  const member = await db.member.create({
    data: {
      name: st?.fullName ?? "Flow Student", email, emailKey: email, status: "ACTIVE", registeredAt: new Date(), activatedAt: new Date(), mobile: st?.phone ?? "9000090001", college: "Sample College",
      courseStartYear: 2025, passOutYear: 2029, yearOfStudy: "2nd year", degreeId: degree.id, departmentId: department.id, studentId: st?.id ?? null,
    },
  });
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await db.memberSession.create({ data: { memberId: member.id, id: sha(token), createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + 3_600_000), userAgent: "e2e" } });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
