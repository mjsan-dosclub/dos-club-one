import "server-only";
import { db } from "@/lib/db";
import { BADGES, type BadgeDef } from "@/lib/badges";
import { POLICY_VERSION } from "@/lib/friday-progress";
import type { FridayProgress } from "./friday-progress";

// Badge awards (DC-254, DC-256, DC-257). Derived badges are written when the rule is met and revoked, with a reason, when it no longer holds
// (for example a certificate was revoked). Awards given by a Super Admin are only read here. Idempotent: the same call twice changes nothing.

export type ShelfBadge = BadgeDef & { earned: boolean; earnedAt: string | null; progress: { have: number; need: number } | null };

export async function syncBadges(memberId: string, p: FridayProgress, now = new Date()): Promise<ShelfBadge[]> {
  const scope = `window:${p.window.start}`;
  const existing = await db.badgeAward.findMany({ where: { memberId, scope } });
  const byKey = new Map(existing.map((a) => [a.badgeKey, a]));
  for (const d of p.derivedBadges) {
    const a = byKey.get(d.key);
    const evidence = { have: d.have, need: d.need, asOf: now.toISOString() };
    if (d.earned && !a) byKey.set(d.key, await db.badgeAward.create({ data: { memberId, badgeKey: d.key, scope, evidence, policyVersion: POLICY_VERSION, earnedAt: now } }));
    else if (d.earned && a?.status === "REVOKED") byKey.set(d.key, await db.badgeAward.update({ where: { id: a.id }, data: { status: "ACTIVE", revokedAt: null, revokedReason: null, evidence } }));
    else if (!d.earned && a?.status === "ACTIVE") byKey.set(d.key, await db.badgeAward.update({ where: { id: a.id }, data: { status: "REVOKED", revokedAt: now, revokedReason: "The rule is no longer met (a session or certificate changed)", evidence } }));
  }
  const given = new Set((await db.badgeAward.findMany({ where: { memberId, scope: "manual", status: "ACTIVE" }, select: { badgeKey: true, earnedAt: true } })).map((a) => a.badgeKey)); // given by a Super Admin
  const progress = new Map(p.derivedBadges.map((d) => [d.key, { have: d.have, need: d.need }]));
  return BADGES.map((b) => {
    const a = byKey.get(b.key);
    const earned = a?.status === "ACTIVE" || (b.source === "manual" && given.has(b.key));
    return { ...b, earned, earnedAt: a?.status === "ACTIVE" ? a.earnedAt.toISOString() : null, progress: progress.get(b.key) ?? null };
  });
}
