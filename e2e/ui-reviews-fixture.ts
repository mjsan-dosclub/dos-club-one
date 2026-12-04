import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Renewal reviews design spec (board 100): the admin session and four fake claims (two pending, approved, not approved). Prints TOKEN.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const JPG = Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACv/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==", "base64");

async function main() {
  const out = execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const token = out.match(/TOKEN:(\S+)/)![1]!;
  const db = scriptClient(TEST_DB);
  await db.mastersClaim.deleteMany({ where: { member: { emailKey: { endsWith: "@rv.example.test" } } } });
  await db.member.deleteMany({ where: { emailKey: { endsWith: "@rv.example.test" } } });
  const rows: [string, string, string, "UNDER_REVIEW" | "APPROVED" | "NOT_APPROVED", number][] = [
    ["Meena Ramesh", "meena.r", "Master's", "UNDER_REVIEW", 1], ["Arun K.", "arun.k", "Another degree", "UNDER_REVIEW", 2],
    ["Divya S.", "divya.s", "Master's", "APPROVED", 3], ["Sana M.", "sana.m", "Master's", "NOT_APPROVED", 4],
  ];
  for (const [name, local, level, status, ago] of rows) {
    const email = `${local}@rv.example.test`;
    const m = await db.member.create({ data: { name, email, emailKey: email, status: "ACTIVE", passOutYear: 2030 } });
    const c = await db.mastersClaim.create({ data: { memberId: m.id, degreeLevel: level, status, reason: status === "NOT_APPROVED" ? "The card is blurred" : null, fileName: "id.jpg", mime: "image/jpeg", sizeBytes: JPG.length, submittedAt: new Date(Date.now() - ago * 86_400_000) } });
    await db.mastersClaimData.create({ data: { claimId: c.id, bytes: JPG } });
  }
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
