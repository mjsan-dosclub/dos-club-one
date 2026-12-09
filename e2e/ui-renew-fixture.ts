import { createHash, randomBytes } from "node:crypto";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the renewal design specs (boards 94, 95): one fake student of the common chapter. Env: FX_LEFT = days left in the term (negative = past the last day), FX_CLAIM = none | review | approved | rejected, FX_PASS = passing-out year. Prints TOKEN and MEMBER.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000 + 19_800_000).toISOString().slice(0, 10);

async function main() {
  const db = scriptClient(TEST_DB);
  const email = "ui-renew@example.test";
  await db.member.deleteMany({ where: { email } });
  await db.chapter.deleteMany({ where: { name: "Fx Billing College" } });
  const left = Number(process.env.FX_LEFT ?? 30);
  const degree = await db.degree.findFirstOrThrow();
  const department = await db.department.findFirstOrThrow();
  const m = await db.member.create({
    data: { degreeId: degree.id, departmentId: department.id, name: "Meena Ramesh", email, emailKey: email, status: "ACTIVE", registeredAt: new Date(), activatedAt: new Date(`${day(left - 364)}T06:00:00Z`), mobile: "+919000099001", college: "Sample College", yearOfStudy: "1st year", courseStartYear: 2026, passOutYear: Number(process.env.FX_PASS ?? 2030), certificateName: "MEENA RAMESH" },
  });
  const claim = process.env.FX_CLAIM ?? "none";
  if (claim !== "none") {
    await db.mastersClaim.create({ data: { memberId: m.id, degreeLevel: "Master's", reviewedAt: claim === "approved" ? new Date(Date.now() - 2 * 86_400_000) : null, fileName: "meena-id-card.jpg", mime: "image/jpeg", sizeBytes: 3, status: claim === "approved" ? "APPROVED" : claim === "rejected" ? "NOT_APPROVED" : "UNDER_REVIEW", reason: claim === "rejected" ? "the photo is not readable" : null, data: { create: { bytes: Buffer.from([0xff, 0xd8, 0xff]) } } } });
  }
  if (process.env.FX_HISTORY) {
    const mk = (status: "PAID" | "CONFIRMING" | "NOT_PAID", ago: number, start: number) => db.membershipRenewal.create({ data: { memberId: m.id, termStart: new Date(day(start)), termEnd: new Date(day(start + 364)), tier: "STUDYING", price: 1000, gatewayCharge: 30, total: 1030, status, paidAt: status === "PAID" ? new Date(Date.now() - ago * 86_400_000) : null, createdAt: new Date(Date.now() - ago * 86_400_000) } });
    await mk("NOT_PAID", 4, left + 1); await mk("CONFIRMING", 3, left + 1); await mk("PAID", 2, left - 363 - 364);
  }
  if (process.env.FX_COLLEGE) {
    const ch = await db.chapter.create({ data: { kind: "COLLEGE", name: "Fx Billing College", seats: 10, startsOn: new Date(day(-100)), endsOn: new Date(day(200)) } });
    await db.member.update({ where: { id: m.id }, data: { chapterId: ch.id } });
  }
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await db.memberSession.create({ data: { memberId: m.id, id: createHash("sha256").update(token).digest("hex"), createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + 3600_000) } });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\nMEMBER:${m.id}\n`);
}
main();
