import "server-only";
import { db } from "@/lib/db";
import { claimDecisionSchema, reviewListSchema } from "@/lib/validation/renewal";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { claimDecision } from "./email/templates";
import { sendEmail } from "./email/send";
import { HttpError } from "./http";
import { getRateCard } from "./renewal";
import { parseOrThrow } from "./validate";

// Renewal reviews (board 100, DC-162): Super Admin sees the ID card and approves or refuses it. Only Super Admin; the card never goes anywhere else.
type Meta = { ip?: string | null; userAgent?: string | null };
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can review ID cards");
};

export type ReviewRow = { id: string; name: string; email: string; chapter: string; degreeLevel: string; status: "UNDER_REVIEW" | "APPROVED" | "NOT_APPROVED"; reason: string | null; submittedAt: Date; reviewedAt: Date | null; cardKept: boolean };
const CHAPTER_COMMON = "DOS Club (common chapter)";

const toRow = (c: { id: string; degreeLevel: string; status: ReviewRow["status"]; reason: string | null; submittedAt: Date; reviewedAt: Date | null; data: { claimId: string } | null; member: { name: string; email: string; chapter: { name: string } | null } }): ReviewRow => ({
  id: c.id, name: c.member.name, email: c.member.email, chapter: c.member.chapter?.name ?? CHAPTER_COMMON, degreeLevel: c.degreeLevel, status: c.status, reason: c.reason, submittedAt: c.submittedAt, reviewedAt: c.reviewedAt, cardKept: c.data !== null,
});
const INCLUDE = { data: { select: { claimId: true } }, member: { select: { name: true, email: true, chapter: { select: { name: true } } } } } as const;

export async function listReviews(actor: SessionAdmin, rawQuery: unknown) {
  requireSuper(actor);
  const q = parseOrThrow(reviewListSchema, rawQuery);
  const status = { pending: "UNDER_REVIEW", approved: "APPROVED", rejected: "NOT_APPROVED", all: undefined }[q.status] as ReviewRow["status"] | undefined;
  const where = { ...(status ? { status } : {}), ...(q.search ? { member: { OR: [{ name: { contains: q.search, mode: "insensitive" as const } }, { email: { contains: q.search, mode: "insensitive" as const } }] } } : {}) };
  const [rows, total, groups, rate] = await Promise.all([
    db.mastersClaim.findMany({ where, include: INCLUDE, orderBy: [{ submittedAt: "desc" }, { id: "asc" }], take: q.limit }),
    db.mastersClaim.count({ where }),
    db.mastersClaim.groupBy({ by: ["status"], _count: { _all: true } }),
    getRateCard(),
  ]);
  const n = (s: string) => groups.find((g) => g.status === s)?._count._all ?? 0;
  return { rows: rows.map(toRow), total, limit: q.limit, counts: { pending: n("UNDER_REVIEW"), approved: n("APPROVED"), rejected: n("NOT_APPROVED"), all: n("UNDER_REVIEW") + n("APPROVED") + n("NOT_APPROVED") }, studyingPrice: rate.studying };
}

export async function getReview(actor: SessionAdmin, id: string): Promise<ReviewRow | null> {
  requireSuper(actor);
  const c = await db.mastersClaim.findUnique({ where: { id }, include: INCLUDE });
  return c ? toRow(c) : null;
}

/** The ID card bytes for the review panel. Super Admin only. */
export async function claimCard(actor: SessionAdmin, id: string): Promise<{ bytes: Uint8Array; mime: string } | null> {
  requireSuper(actor);
  const c = await db.mastersClaim.findUnique({ where: { id }, select: { mime: true, data: { select: { bytes: true } } } });
  return c?.data ? { bytes: c.data.bytes, mime: c.mime } : null;
}

/** Approve, or refuse with the reason the student sees. Only a claim still under review can be decided. Logged, and the student is emailed. */
export async function decideClaim(actor: SessionAdmin, id: string, raw: unknown, meta: Meta = {}, renewUrl = `${process.env.APP_ORIGIN ?? ""}/renew`): Promise<ReviewRow> {
  requireSuper(actor);
  const d = parseOrThrow(claimDecisionSchema, raw);
  const status = d.decision === "APPROVE" ? "APPROVED" : "NOT_APPROVED";
  const reason = d.decision === "NOT_APPROVE" ? d.reason : null;
  const claim = await db.$transaction(async (tx) => {
    const done = await tx.mastersClaim.updateMany({ where: { id, status: "UNDER_REVIEW" }, data: { status, reason, reviewedAt: new Date(), reviewedBy: actor.id } });
    if (done.count === 0) {
      if (!(await tx.mastersClaim.findUnique({ where: { id }, select: { id: true } }))) throw new HttpError(404, "That ID card was not found");
      throw new HttpError(409, "This ID card was already reviewed");
    }
    await audit(tx, { actorId: actor.id, action: d.decision === "APPROVE" ? "claim.approve" : "claim.not_approve", entity: "MastersClaim", entityId: id, before: { status: "UNDER_REVIEW" }, after: { status }, reason, ip: meta.ip, userAgent: meta.userAgent });
    return tx.mastersClaim.findUniqueOrThrow({ where: { id }, include: INCLUDE });
  });
  // The decision stands even when the email cannot go (not set up, suppressed); nothing about the ID card is in the message.
  try {
    const m = claim.member;
    const mail = claimDecision({ firstName: m.name.split(" ")[0] ?? m.name, approved: status === "APPROVED", reason: reason ?? undefined, renewUrl });
    await sendEmail({ to: { email: m.email, name: m.name }, subject: mail.subject, text: mail.text, html: mail.html, idempotencyKey: `claim-${id}-${status}` });
  } catch {
    // e.g. the site address is not https yet: the decision is already saved and logged
  }
  return toRow(claim);
}
