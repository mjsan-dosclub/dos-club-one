import { createHash, randomBytes } from "node:crypto";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by e2e/ui-notifications.spec.ts: one fake student with four open notifications (one per dot colour) and a session token.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function fixture() {
  const db = scriptClient(TEST_DB);
  const email = "ui-notes@example.test";
  await db.member.deleteMany({ where: { email } });
  const degree = await db.degree.findFirstOrThrow();
  const department = await db.department.findFirstOrThrow();
  const m = await db.member.create({
    data: { degreeId: degree.id, departmentId: department.id, name: "Meena Ramesh", email, emailKey: email, status: "ACTIVE", registeredAt: new Date(), activatedAt: new Date(), mobile: "+919000099002", yearOfStudy: "3rd year", college: "Sample College of Engineering", courseStartYear: 2024, passOutYear: 2028 },
  });
  const rows: [string, string, string][] = [["SESSION_DONE", "Your certificate for EP 20 is ready", "Download it or add it to LinkedIn."], ["NEW_ROLE", "A new role matches you", "Open it to see the skills it needs."], ["PROFILE_INCOMPLETE", "Finish your profile", "A few sections are still empty."], ["ROLE_SKILLS", "Skills added for your role", "Check them in your profile."]];
  for (const [i, [kind, title, body]] of rows.entries()) await db.nudge.create({ data: { memberId: m.id, kind, key: `ui-${i}`, title, body, href: "/skills", createdAt: new Date(Date.now() - (i + 1) * 3600_000) } });
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await db.memberSession.create({ data: { memberId: m.id, id: createHash("sha256").update(token).digest("hex"), createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + 3600_000) } });
  await db.$disconnect();
  return token;
}

fixture().then((t) => process.stdout.write(`TOKEN:${t}\n`));
