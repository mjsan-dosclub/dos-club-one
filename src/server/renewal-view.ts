import "server-only";
import { db } from "@/lib/db";
import { addDays, termEnd, todayInIndia } from "@/lib/chapter";
import { renewalBanner, renewalQuote, termState, yearOptions, canContinueToPayment, type MastersStatus, type TermState } from "@/lib/renewal";
import { getRateCard, memberLastDay } from "./renewal";

export type RenewalState = "renew" | "renewed" | "grace" | "ended" | "seat_not_kept" | "not_for_you";

/** Everything the Renew page (boards 94, 95) shows, read on the server for the signed-in student only. */
export async function renewalView(memberId: string, now = new Date()) {
  const m = await db.member.findUniqueOrThrow({ where: { id: memberId }, include: { chapter: { select: { kind: true } } } });
  const today = todayInIndia(now);
  const lastDay = await memberLastDay(memberId);
  const joinedOn = m.activatedAt ? todayInIndia(m.activatedAt) : null;
  const own = !m.chapter || m.chapter.kind === "COMMON";
  const notKept = !own && m.status === "DEACTIVATED";
  const term: TermState | null = lastDay ? termState(lastDay, today) : null;
  const claim = await db.mastersClaim.findFirst({ where: { memberId }, orderBy: { submittedAt: "desc" } });
  const masters: MastersStatus = claim ? claim.status : "NONE";
  const paid = await db.membershipRenewal.findFirst({ where: { memberId, status: "PAID" }, orderBy: { termEnd: "desc" } });
  const waiting = await db.membershipRenewal.findFirst({ where: { memberId, status: "CONFIRMING" }, orderBy: { createdAt: "desc" } });
  let state: RenewalState = "renew";
  if (!own && !notKept) state = "not_for_you";
  else if (notKept) state = "seat_not_kept";
  else if (term?.kind === "ended") state = "ended";
  else if (term?.kind === "grace") state = "grace";
  else if (paid && lastDay && paid.termEnd.toISOString().slice(0, 10) === lastDay && !renewalBanner(lastDay, today)) state = "renewed";
  const due = lastDay ? addDays(lastDay, 1) : null;
  const quote = m.passOutYear != null ? renewalQuote({ passOutYear: m.passOutYear, today, masters, card: await getRateCard() }) : null;
  return {
    state, today, joinedOn, lastDay, due, newLastDay: due ? termEnd(due) : null, term,
    passOutYear: m.passOutYear, yearOfStudy: m.yearOfStudy, yearOptions: yearOptions({ yearAtJoining: m.yearOfStudy ?? "" }),
    claim: claim ? { status: claim.status, degreeLevel: claim.degreeLevel, fileName: claim.fileName, submittedAt: todayInIndia(claim.submittedAt), reason: claim.reason } : null,
    quote, canPay: !!quote && canContinueToPayment({ masters, claimed: !!claim }),
    waitingId: waiting?.id ?? null, renewedUntil: paid ? paid.termEnd.toISOString().slice(0, 10) : null,
    banner: lastDay && own ? renewalBanner(lastDay, today) : null,
  };
}
