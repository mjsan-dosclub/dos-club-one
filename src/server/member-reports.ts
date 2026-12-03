import "server-only";
import { db } from "@/lib/db";
import { REPORT_REASONS, decisionSchema } from "@/lib/validation/zing";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { HttpError } from "./http";
import { parseOrThrow } from "./validate";

// Member reports (canvas 75, DC-099, DC-100). Super Admin only (reporter identity is private). Three actions, each needs a note and is audited; nothing else is defined for Warn member.
type Meta = { ip?: string | null; userAgent?: string | null };
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can review reports");
};
export const reportCode = (seq: number) => `R-${String(seq).padStart(4, "0")}`;

export type ReportRow = { id: string; code: string; reportedOn: string; reason: string; reasonLabel: string; state: string; reported: string; hackathon: string | null };
export async function listReports(actor: SessionAdmin, filter: { state?: string; reason?: string; hackathonId?: string } = {}): Promise<ReportRow[]> {
  requireSuper(actor);
  const rows = await db.memberReport.findMany({
    where: { ...(filter.state ? { state: filter.state } : {}), ...(filter.reason ? { reason: filter.reason } : {}), ...(filter.hackathonId ? { request: { hackathonId: filter.hackathonId } } : {}) }, orderBy: { createdAt: "desc" }, take: 200,
    include: { reported: { select: { name: true, college: true } }, request: { select: { hackathon: { select: { title: true } } } } },
  });
  return rows.map((r) => ({ id: r.id, code: reportCode(r.seq), reportedOn: r.createdAt.toISOString(), reason: r.reason, reasonLabel: REPORT_REASONS[r.reason as keyof typeof REPORT_REASONS] ?? r.reason, state: r.state, reported: `${r.reported.name}${r.reported.college ? ` · ${r.reported.college}` : ""}`, hackathon: r.request?.hackathon.title ?? null }));
}

/** Hackathons that have at least one report: the options of the Hackathon filter. */
export async function reportHackathons(actor: SessionAdmin): Promise<{ id: string; title: string }[]> {
  requireSuper(actor);
  return db.hackathonEvent.findMany({ where: { requests: { some: { reports: { some: {} } } } }, select: { id: true, title: true }, orderBy: { title: "asc" } });
}

export async function getReport(actor: SessionAdmin, id: string, meta: Meta = {}) {
  requireSuper(actor);
  const r = await db.memberReport.findUnique({ where: { id }, include: { reporter: { select: { name: true, college: true } }, reported: { select: { id: true, name: true, college: true } }, request: { include: { hackathon: { select: { title: true } } } } } });
  if (!r) throw new HttpError(404, "Report not found");
  if (r.state === "NEW") {
    await db.$transaction(async (tx) => {
      await tx.memberReport.update({ where: { id }, data: { state: "IN_REVIEW" } });
      await audit(tx, { actorId: actor.id, action: "report.open", entity: "member_report", entityId: id, ...meta });
    });
    r.state = "IN_REVIEW";
  }
  const earlier = await db.memberReport.findMany({ where: { reportedId: r.reportedId, id: { not: id } }, select: { decision: true } });
  return { ...r, code: reportCode(r.seq), reasonLabel: REPORT_REASONS[r.reason as keyof typeof REPORT_REASONS] ?? r.reason, earlier: { total: earlier.length, dismissed: earlier.filter((e) => e.decision === "DISMISS").length, blocks: await db.memberBlock.count({ where: { blockedId: r.reportedId } }) } };
}

export async function decideReport(actor: SessionAdmin, id: string, raw: unknown, meta: Meta = {}) {
  requireSuper(actor);
  const v = parseOrThrow(decisionSchema, raw);
  await db.$transaction(async (tx) => {
    const r = await tx.memberReport.findUnique({ where: { id } });
    if (!r) throw new HttpError(404, "Report not found");
    if (r.state === "RESOLVED") throw new HttpError(409, "This report already has a decision.");
    await tx.memberReport.update({ where: { id }, data: { state: "RESOLVED", decision: v.decision, note: v.note, decidedBy: actor.id, decidedAt: new Date() } });
    if (v.decision === "REMOVE") await tx.memberZing.updateMany({ where: { memberId: r.reportedId }, data: { removedAt: new Date(), showCard: false } });
    // The reporter stays blocked from the reported member whatever the decision (board 75): the block was made when they reported.
    await tx.adminNotification.updateMany({ where: { taskKey: `report:${id}`, doneAt: null }, data: { doneAt: new Date() } });
    await audit(tx, { actorId: actor.id, action: `report.${v.decision.toLowerCase()}`, entity: "member_report", entityId: id, after: { reportedId: r.reportedId, note: v.note }, ...meta });
  });
}
