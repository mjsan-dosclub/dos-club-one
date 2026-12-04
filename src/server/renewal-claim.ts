import "server-only";
import { db } from "@/lib/db";
import { claimSchema, idCardProblem } from "@/lib/validation/renewal";
import { yearOptions } from "@/lib/renewal";
import { HttpError } from "./http";
import { parseOrThrow } from "./validate";
import { renewalPayUrl, startRenewal } from "./renewal";

/** The student's master's claim with the ID card (board 94). A new one replaces older ones that were not approved; it starts under review. */
export async function submitMastersClaim(memberId: string, raw: { degreeLevel: unknown; file: { name: string; mime: string; bytes: Uint8Array } | null }) {
  const v = parseOrThrow(claimSchema, { degreeLevel: raw.degreeLevel });
  const f = raw.file ?? { name: "", mime: "", bytes: new Uint8Array(0) };
  const problem = idCardProblem(f);
  if (problem) throw new HttpError(400, problem);
  return db.$transaction(async (tx) => {
    await tx.mastersClaim.deleteMany({ where: { memberId, status: { not: "APPROVED" } } });
    return tx.mastersClaim.create({ data: { memberId, degreeLevel: v.degreeLevel, fileName: f.name.slice(0, 120), mime: f.mime, sizeBytes: f.bytes.length, data: { create: { bytes: Buffer.from(f.bytes) } } } });
  });
}

/** Withdraws the claim (the box is unticked): the card is deleted with it. */
export async function withdrawMastersClaim(memberId: string) {
  await db.mastersClaim.deleteMany({ where: { memberId, status: { not: "APPROVED" } } });
}

/** Continue to payment: the year of study is one of the offered ones (the passing-out year is never changed here), then the waiting renewal is made and the payment address returned. */
export async function beginRenewal(memberId: string, yearOfStudy: string, now = new Date()): Promise<{ id: string; url: string }> {
  const m = await db.member.findUnique({ where: { id: memberId }, select: { yearOfStudy: true } });
  if (!m) throw new HttpError(404, "Not found.");
  if (!yearOptions({ yearAtJoining: m.yearOfStudy ?? "" }).includes(yearOfStudy)) throw new HttpError(400, "Select one of the years offered.");
  const { id } = await startRenewal(memberId, now);
  const url = renewalPayUrl(id);
  await db.member.update({ where: { id: memberId }, data: { yearOfStudy } });
  return { id, url };
}
