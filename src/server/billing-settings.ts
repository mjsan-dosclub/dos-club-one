import "server-only";
import { db } from "@/lib/db";
import { billingSettingsSchema, type BillingSettingsInput } from "@/lib/validation/renewal";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { HttpError } from "./http";
import { parseOrThrow } from "./validate";

// Billing settings (board 101, DC-162, DC-197): Super Admin only, every change in the audit log. A saved price applies to new payments only; payments already made keep their own copy.
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can change billing settings");
};

export type BillingSettings = Omit<BillingSettingsInput, "gstRate" | "gatewayPercent"> & { gatewayPercent: number; gstRate: number | null; updatedAt: Date };

const view = (r: Awaited<ReturnType<typeof db.billingSettings.findUniqueOrThrow>>): BillingSettings => ({
  studyingPrice: r.studyingPrice, passedUnderOnePrice: r.passedUnderOnePrice, passedOverOnePrice: r.passedOverOnePrice, corporatePrice: r.corporatePrice,
  gatewayEnabled: r.gatewayEnabled, gatewayPercent: Number(r.gatewayPercent), gstEnabled: r.gstEnabled, gstin: r.gstin, gstRate: r.gstRate === null ? null : Number(r.gstRate),
  legalName: r.legalName ?? "", address: r.address ?? "", receiptGstin: r.receiptGstin, contactEmail: r.contactEmail ?? "", updatedAt: r.updatedAt,
});

export async function getBillingSettings(actor: SessionAdmin): Promise<BillingSettings> {
  requireSuper(actor);
  return view(await db.billingSettings.findUniqueOrThrow({ where: { id: 1 } }));
}

export async function saveBillingSettings(actor: SessionAdmin, raw: unknown, meta: { ip?: string | null; userAgent?: string | null } = {}): Promise<BillingSettings> {
  requireSuper(actor);
  const d = parseOrThrow(billingSettingsSchema, raw);
  return db.$transaction(async (tx) => {
    const before = view(await tx.billingSettings.findUniqueOrThrow({ where: { id: 1 } }));
    const row = await tx.billingSettings.update({ where: { id: 1 }, data: { ...d, updatedBy: actor.id } });
    const after = view(row);
    const keys = (Object.keys(d) as (keyof BillingSettingsInput)[]).filter((k) => before[k] !== after[k]);
    if (keys.length) await audit(tx, { actorId: actor.id, action: "billing.settings.save", entity: "BillingSettings", entityId: "1", before: Object.fromEntries(keys.map((k) => [k, before[k]])), after: Object.fromEntries(keys.map((k) => [k, after[k]])), ip: meta.ip, userAgent: meta.userAgent });
    return after;
  });
}

export const TIER_LABEL: Record<string, string> = { STUDYING: "Studying", UNDER_1Y: "Passed out, under 1 year", OVER_1Y: "Passed out, over 1 year", MASTERS: "Master's" };
export type PaymentRow = { id: string; paidAt: Date; payer: string; type: string; price: number; charge: number; total: number };

/** Paid renewals, newest first. Corporate payments have no record yet (OQ-182). */
export async function paymentHistory(actor: SessionAdmin, limit = 50): Promise<{ rows: PaymentRow[]; total: number }> {
  requireSuper(actor);
  const where = { status: "PAID" as const };
  const [rows, total] = await Promise.all([
    db.membershipRenewal.findMany({ where, orderBy: [{ paidAt: "desc" }, { id: "asc" }], take: limit, include: { member: { select: { name: true } } } }),
    db.membershipRenewal.count({ where }),
  ]);
  return { total, rows: rows.map((r) => ({ id: r.id, paidAt: r.paidAt ?? r.createdAt, payer: r.member.name, type: TIER_LABEL[r.tier] ?? r.tier, price: Number(r.price), charge: Number(r.gatewayCharge), total: Number(r.total) })) };
}
