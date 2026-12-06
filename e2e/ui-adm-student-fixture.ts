import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Super Admin student profile spec (board 103): the admin session, plus the Nth student (by code) made ready with an active sign-in account and a Passport. Prints TOKEN, CODE, SID, CID.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function main() {
  const n = Number(process.argv[2] ?? 0);
  const out = execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const token = out.match(/TOKEN:(\S+)/)![1]!;
  const db = scriptClient(TEST_DB);
  const def = await db.studentStatus.findFirstOrThrow({ where: { isDefault: true } });
  const s = (await db.student.findMany({ where: { studentCode: { startsWith: "DOS-" } }, orderBy: { studentCode: "asc" }, take: n + 1 }))[n]!;
  await db.student.update({ where: { id: s.id }, data: { deletedAt: null, statusId: def.id, fullName: `Sp Student ${n}` } });
  await db.member.deleteMany({ where: { OR: [{ studentId: s.id }, { emailKey: `sp-fixture-${n}@example.test` }] } });
  const m = await db.member.create({ data: { name: `Sp Student ${n}`, email: `sp-fixture-${n}@example.test`, emailKey: `sp-fixture-${n}@example.test`, status: "ACTIVE", activatedAt: new Date(), registeredAt: new Date(), studentId: s.id, chapterId: s.chapterId === "common" ? null : s.chapterId } });
  await db.passportCard.create({ data: { memberId: m.id, passportId: `DOSCLUB-PASS-SP0${n}-TEST` } });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\nCODE:${s.studentCode}\nSID:${s.id}\nCID:${s.chapterId}\n`);
}
main();
