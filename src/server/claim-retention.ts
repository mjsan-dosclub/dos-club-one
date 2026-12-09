import "server-only";
import { db } from "@/lib/db";
import { todayInIndia } from "@/lib/chapter";
import { termState } from "@/lib/renewal";
import { audit } from "./audit";
import { memberLastDay } from "./renewal";

// DC-162: the student ID card is kept until the membership expires, then deleted. Expired = the term and its 7 days of grace are over (India date).
// Only the image bytes go; the claim row stays as the record of what was decided. Run by the daily job.
export async function purgeExpiredIdCards(now = new Date()): Promise<{ deleted: number }> {
  const today = todayInIndia(now);
  const held = await db.mastersClaimData.findMany({ select: { claimId: true, claim: { select: { memberId: true } } } });
  const byMember = new Map<string, string[]>();
  for (const h of held) byMember.set(h.claim.memberId, [...(byMember.get(h.claim.memberId) ?? []), h.claimId]);
  let deleted = 0;
  for (const [memberId, claimIds] of byMember) {
    const last = await memberLastDay(memberId);
    if (!last || termState(last, today).kind !== "ended") continue; // not started, or still inside the term or its grace
    await db.$transaction(async (tx) => {
      const r = await tx.mastersClaimData.deleteMany({ where: { claimId: { in: claimIds } } });
      deleted += r.count;
      await audit(tx, { actorId: null, action: "claim.card_deleted", entity: "MastersClaim", entityId: claimIds[0], after: { claims: claimIds.length, lastDay: last } });
    });
  }
  return { deleted };
}
