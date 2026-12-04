import { createHash, randomBytes } from "node:crypto";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the renewal design specs (boards 94, 95): one fake student of the common chapter. Env: FX_LEFT = days left in the term (negative = past the last day), FX_CLAIM = none | review | approved | rejected, FX_PASS = passing-out year. Prints TOKEN and MEMBER.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000 + 19_800_000).toISOString().slice(0, 10);

async function main() {
  const db = scriptClient(TEST_DB);
  const email = "ui-renew@example.test";
  await db.member.deleteMany({ where: { email } });
  const left = Number(process.env.FX_LEFT ?? 30);
  const degree = await db.degree.findFirstOrThrow();
  const department = await db.department.findFirstOrThrow();
  const m = await db.member.create({
    data: { degreeId: degree.id, departmentId: department.id, name: "Meena Ramesh", email, emailKey: email, status: "ACTIVE", registeredAt: new Date(), activatedAt: new Date(`${day(left - 364)}T06:00:00Z`), mobile: "+919000099001", yearOfStudy: "1st year", courseStartYear: 2026, passOutYear: Number(process.env.FX_PASS ?? 2030), certificateName: "MEENA RAMESH" },
  });
  const claim = process.env.FX_CLAIM ?? "none";
  if (claim !== "none") {
    await db.mastersClaim.create({ data: { memberId: m.id, degreeLevel: "Master's", fileName: "meena-id-card.jpg", mime: "image/jpeg", sizeBytes: 3, status: claim === "approved" ? "APPROVED" : claim === "rejected" ? "NOT_APPROVED" : "UNDER_REVIEW", reason: claim === "rejected" ? "the photo is not readable" : null, data: { create: { bytes: Buffer.from([0xff, 0xd8, 0xff]) } } } });
  }
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await db.memberSession.create({ data: { memberId: m.id, id: createHash("sha256").update(token).digest("hex"), createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + 3600_000) } });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\nMEMBER:${m.id}\n`);
}
main();
