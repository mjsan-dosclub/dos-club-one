import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Billing settings design spec (board 101): the admin session, the default rate card with empty receipt details, and two paid renewals. Prints TOKEN.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function main() {
  const out = execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const token = out.match(/TOKEN:(\S+)/)![1]!;
  const db = scriptClient(TEST_DB);
  await db.billingSettings.update({ where: { id: 1 }, data: { studyingPrice: 1000, passedUnderOnePrice: 2500, passedOverOnePrice: 5000, corporatePrice: 25000, gatewayEnabled: true, gatewayPercent: 3, gstEnabled: false, gstin: null, gstRate: null, legalName: null, address: null, receiptGstin: null, contactEmail: null } });
  await db.member.deleteMany({ where: { emailKey: { endsWith: "@bl.example.test" } } });
  const rows: [string, string, string, number, number, number][] = [["Meena Ramesh", "meena", "STUDYING", 1000, 30, 4], ["Arun K.", "arun", "UNDER_1Y", 2500, 75, 5]];
  for (const [name, local, tier, price, charge, ago] of rows) {
    const email = `${local}@bl.example.test`;
    const m = await db.member.create({ data: { name, email, emailKey: email, status: "ACTIVE", passOutYear: 2030 } });
    await db.membershipRenewal.create({ data: { memberId: m.id, termStart: new Date("2027-12-15"), termEnd: new Date("2028-12-13"), tier, price, gatewayCharge: charge, total: price + charge, status: "PAID", paidAt: new Date(Date.now() - ago * 86_400_000) } });
  }
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
