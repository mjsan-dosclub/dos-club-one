import "server-only";
import { db } from "@/lib/db";
import { todayInIndia } from "@/lib/chapter";
import { termState } from "@/lib/renewal";
import { isOwnMember } from "@/server/billing-view";
import { memberLastDay } from "@/server/renewal";

/**
 * DC-371: the phone app is closed to a member who joined on their own once the term and its 7 days of grace are over.
 * The website stays open to them, because that is where they renew. College students are closed by the chapter rule.
 */
export async function ownMembershipEnded(memberId: string, now = new Date()): Promise<boolean> {
  if (!(await isOwnMember(memberId))) return false;
  const last = await memberLastDay(memberId);
  return !!last && termState(last, todayInIndia(now)).kind === "ended";
}

/** The same question for a phone token that was refused: true only when the refusal is this member's own ended term. */
export async function endedForToken(memberId: string | null, now = new Date()): Promise<boolean> {
  if (!memberId) return false;
  const m = await db.member.findUnique({ where: { id: memberId }, select: { status: true } });
  return !!m && m.status !== "DEACTIVATED" && (await ownMembershipEnded(memberId, now));
}
