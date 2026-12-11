import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by e2e/ui-passport-check.spec.ts: three students with a Passport ID each (active, deactivated, expired).
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const IDS = { active: "DOSCLUB-PASS-7K4Q-9M2X", deactivated: "DOSCLUB-PASS-7K4Q-9M3X", expired: "DOSCLUB-PASS-7K4Q-9M4X" };

async function main() {
  const db = scriptClient(TEST_DB);
  await db.passportCard.deleteMany({ where: { passportId: { in: Object.values(IDS) } } });
  await db.member.deleteMany({ where: { email: { endsWith: "@ui-pcheck.example.test" } } });
  const mk = async (key: keyof typeof IDS, data: object) => {
    const email = `${key}@ui-pcheck.example.test`;
    const m = await db.member.create({ data: { name: `Check ${key}`, email, emailKey: email, status: "ACTIVE", ...data } });
    await db.passportCard.create({ data: { memberId: m.id, passportId: IDS[key], issuedAt: new Date("2026-12-05T06:00:00Z") } });
  };
  await mk("active", {});
  await mk("deactivated", { status: "DEACTIVATED" });
  await mk("expired", { expiresOn: new Date(new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10)) });
  await db.$disconnect();
  process.stdout.write(`FIX:${JSON.stringify(IDS)}\n`);
}
main();
