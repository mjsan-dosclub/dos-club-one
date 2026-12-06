import "server-only";
import { db } from "@/lib/db";
import { addDays, todayInIndia } from "@/lib/chapter";
import { renewalQuote } from "@/lib/renewal";
import { getRateCard } from "./renewal";
import { renewalView } from "./renewal-view";

// Billing (board 99, DC-162): the individual member's own membership and payments. Only for members who joined on their own (no college chapter); a college-paid member gets null and no tab.
export type PaymentStatus = "PAID" | "CONFIRMING" | "NOT_PAID" | "CANCELLED";
export type BillingView = NonNullable<Awaited<ReturnType<typeof billingView>>>;

export const isOwnMember = async (memberId: string): Promise<boolean> => {
  const m = await db.member.findUnique({ where: { id: memberId }, select: { chapter: { select: { kind: true } } } });
  return !!m && (!m.chapter || m.chapter.kind === "COMMON");
};

export async function billingView(memberId: string, now = new Date()) {
  if (!(await isOwnMember(memberId))) return null;
  const v = await renewalView(memberId, now);
  const [member, card, rows, current, approved, joined] = await Promise.all([
    db.member.findUniqueOrThrow({ where: { id: memberId }, select: { activatedAt: true, passOutYear: true } }),
    getRateCard(),
    db.membershipRenewal.findMany({ where: { memberId }, orderBy: [{ createdAt: "desc" }, { id: "asc" }] }),
    db.membershipRenewal.findFirst({ where: { memberId, status: "PAID" }, orderBy: { termEnd: "desc" } }),
    db.mastersClaim.findFirst({ where: { memberId, status: "APPROVED" }, orderBy: { reviewedAt: "desc" }, select: { reviewedAt: true } }),
    db.auditLog.findFirst({ where: { action: "joining.paid", entity: "member", entityId: memberId }, select: { after: true } }), // the payment that made them a member on the OSF site (DC-212)
  ]);
  const joiningRef = (joined?.after as { paymentRef?: string } | null)?.paymentRef ?? null;
  // The price shown is the tier on the renewal due date, not today (DC-213), so it matches the year the renewal will fall in.
  const onDue = v.due && member.passOutYear != null ? renewalQuote({ passOutYear: member.passOutYear, today: v.due, masters: v.claim ? v.claim.status : "NONE", card }) : null;
  // The term shown is the current one: the latest paid renewal when it ends on the member's last day, otherwise from joining.
  const start = current && v.lastDay && current.termEnd.toISOString().slice(0, 10) === v.lastDay ? current.termStart.toISOString().slice(0, 10) : member.activatedAt ? todayInIndia(member.activatedAt) : null;
  const opensOn = v.due ? addDays(v.due, -30) : null;
  const open = v.state === "grace" || v.state === "ended" || (v.state === "renew" && !!v.banner);
  return {
    status: v.term?.kind === "grace" ? "grace" : v.term?.kind === "ended" ? "expired" : "active" as "active" | "grace" | "expired",
    start, lastDay: v.lastDay, due: v.due, state: v.state, renewedUntil: v.renewedUntil,
    price: (onDue ?? v.quote)?.price ?? null, priceOn: onDue ? v.due : null, gatewayPercent: card.gatewayPercent,
    idCard: approved?.reviewedAt ? { approvedOn: todayInIndia(approved.reviewedAt) } : null,
    open, opensOn,
    history: rows.map((r) => ({ id: r.id, on: todayInIndia(r.paidAt ?? r.createdAt), price: Number(r.price), status: r.status as PaymentStatus, kind: (joiningRef !== null && r.reference === joiningRef ? "joining" : "renewal") as "joining" | "renewal" })),
  };
}
