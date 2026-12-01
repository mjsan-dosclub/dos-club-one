// DEV ONLY: add one invited member to the LOCAL database so you can try a real sign-in.
// Usage: npx tsx scripts/dev-add-member.ts you@example.com "Your Name"
import { normaliseEmail } from "../src/server/identity/resolve";
import { scriptClient } from "../prisma/client-for-scripts";

async function main() {
  if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("dev-add-member refuses to run against a non-local DATABASE_URL");
  const [email, name = "Local Test"] = process.argv.slice(2);
  if (!email || !email.includes("@")) throw new Error('Usage: npx tsx scripts/dev-add-member.ts you@example.com "Your Name"');
  const db = scriptClient();
  const emailKey = normaliseEmail(email);
  const m = await db.member.upsert({ where: { emailKey }, create: { name, email, emailKey, college: "Local Test College" }, update: {} });
  console.log(`Member ready: ${m.status}, registered: ${m.registeredAt ? "yes" : "no"}`);
  await db.$disconnect();
}
main();
