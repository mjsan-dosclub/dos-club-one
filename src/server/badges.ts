import "server-only";
import { db } from "@/lib/db";
import { BADGES, type BadgeDef } from "@/lib/badges";
import { POLICY_VERSION } from "@/lib/friday-progress";
import { audit } from "./audit";
import { HttpError } from "./http";
import type { FridayProgress } from "./friday-progress";
import type { PortalAdmin } from "./page-auth";

// Badge awards (DC-254, DC-256, DC-257). Derived badges are written when the rule is met and revoked, with a reason, when it no longer holds
// (for example a certificate was revoked). Awards given by a Super Admin are only read here. Idempotent: the same call twice changes nothing.

export type ShelfBadge = BadgeDef & { earned: boolean; earnedAt: string | null; progress: { have: number; need: number; hint?: string } | null };

// If the awards table cannot be read or written (for example the migration has not run yet), the page still opens: the badges are worked out
// from the student's numbers without being saved, and the hand-given ones show as not given. The failure is logged.
function unsaved(p: FridayProgress): ShelfBadge[] {
  const by = new Map(p.derivedBadges.map((d) => [d.key, d]));
  return BADGES.map((b) => { const d = by.get(b.key); return { ...b, earned: !!d?.earned, earnedAt: null, progress: d ? { have: d.have, need: d.need, hint: d.hint } : null }; });
}

export async function syncBadges(memberId: string, p: FridayProgress, now = new Date()): Promise<ShelfBadge[]> {
  try { return await syncBadgesSaved(memberId, p, now); } catch (e) { console.error("badge awards unavailable, showing unsaved badges", e instanceof Error ? e.message : e); return unsaved(p); }
}

async function syncBadgesSaved(memberId: string, p: FridayProgress, now: Date): Promise<ShelfBadge[]> {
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
  const progress = new Map(p.derivedBadges.map((d) => [d.key, { have: d.have, need: d.need, hint: d.hint }]));
  return BADGES.map((b) => {
    const a = byKey.get(b.key);
    const earned = a?.status === "ACTIVE" || (b.source === "manual" && given.has(b.key));
    return { ...b, earned, earnedAt: a?.status === "ACTIVE" ? a.earnedAt.toISOString() : null, progress: progress.get(b.key) ?? null };
  });
}

// Badges a Super Admin gives or removes by hand (DC-259). A reason is required and every change is audited.
const MANUAL = BADGES.filter((b) => b.source === "manual").map((b) => b.key);
const reasonOf = (r: unknown) => { const t = typeof r === "string" ? r.trim() : ""; if (t.length < 3 || t.length > 300) throw new HttpError(400, "Write a short reason (3 to 300 characters)"); return t; };

// Super Admin may give any hand-given badge; an Admin only confirms Hackathon Participant (DC-261).
const mayChange = (admin: Pick<PortalAdmin, "role">, badgeKey: string) => admin.role === "SUPER_ADMIN" || (admin.role === "ADMIN" && badgeKey === "hackathon-participant");

export async function giveBadge(admin: Pick<PortalAdmin, "id" | "role">, memberId: string, badgeKey: string, reasonRaw: unknown, meta: { ip?: string; userAgent?: string | null } = {}) {
  if (!mayChange(admin, badgeKey)) throw new HttpError(403, "Not allowed");
  if (!MANUAL.includes(badgeKey)) throw new HttpError(400, "This badge is earned by the student, not given");
  const reason = reasonOf(reasonRaw);
  if (!(await db.member.findUnique({ where: { id: memberId }, select: { id: true } }))) throw new HttpError(404, "Student not found");
  const rows = await db.badgeAward.findMany({ where: { memberId, scope: "manual", status: "ACTIVE" }, select: { badgeKey: true } });
  const held = new Set(rows.map((r) => r.badgeKey));
  if (held.has(badgeKey)) throw new HttpError(409, "The student already has this badge");
  if (badgeKey === "lead-ambassador" && !held.has("chapter-ambassador")) throw new HttpError(409, "Give Chapter Ambassador first");
  await db.$transaction(async (tx) => {
    const evidence = { givenBy: admin.id, reason };
    await tx.badgeAward.upsert({
      where: { memberId_badgeKey_scope: { memberId, badgeKey, scope: "manual" } },
      create: { memberId, badgeKey, scope: "manual", policyVersion: POLICY_VERSION, evidence },
      update: { status: "ACTIVE", earnedAt: new Date(), revokedAt: null, revokedReason: null, evidence },
    });
    await audit(tx, { actorId: admin.id, action: "BADGE_GIVEN", entity: "member", entityId: memberId, after: { badgeKey }, reason, ...meta });
  });
}

export async function removeBadge(admin: Pick<PortalAdmin, "id" | "role">, memberId: string, badgeKey: string, reasonRaw: unknown, meta: { ip?: string; userAgent?: string | null } = {}) {
  if (!mayChange(admin, badgeKey)) throw new HttpError(403, "Not allowed");
  if (!MANUAL.includes(badgeKey)) throw new HttpError(400, "This badge is earned by the student, not given");
  const reason = reasonOf(reasonRaw);
  const rows = await db.badgeAward.findMany({ where: { memberId, scope: "manual", status: "ACTIVE" }, select: { badgeKey: true } });
  const held = new Set(rows.map((r) => r.badgeKey));
  if (!held.has(badgeKey)) throw new HttpError(409, "The student does not have this badge");
  if (badgeKey === "chapter-ambassador" && held.has("lead-ambassador")) throw new HttpError(409, "Remove Lead Ambassador first");
  await db.$transaction(async (tx) => {
    await tx.badgeAward.update({ where: { memberId_badgeKey_scope: { memberId, badgeKey, scope: "manual" } }, data: { status: "REVOKED", revokedAt: new Date(), revokedReason: reason } });
    await audit(tx, { actorId: admin.id, action: "BADGE_REMOVED", entity: "member", entityId: memberId, before: { badgeKey }, reason, ...meta });
  });
}

/** What the Super Admin sees for one student: each hand-given badge and whether it is held. */
export async function manualBadgesOf(memberId: string) {
  try { return await manualBadgesSaved(memberId); } catch (e) { // the awards table may not exist yet: show the badges as not given, never break the student page
    console.error("badge awards unavailable", e instanceof Error ? e.message : e);
    return BADGES.filter((b) => b.source === "manual").map((b) => ({ ...b, held: false, since: null as string | null, entries: [] as string[] }));
  }
}

async function manualBadgesSaved(memberId: string) {
  const rows = await db.badgeAward.findMany({ where: { memberId, scope: "manual", status: "ACTIVE" }, select: { badgeKey: true, earnedAt: true } });
  const held = new Map(rows.map((r) => [r.badgeKey, r.earnedAt.toISOString()]));
  const sid = (await db.member.findUnique({ where: { id: memberId }, select: { studentId: true } }))?.studentId;
  const entries = sid ? await db.studentAccomplishment.findMany({ where: { studentId: sid, type: "HACKATHON" }, select: { title: true }, orderBy: { createdAt: "asc" }, take: 5 }) : []; // what the student typed, so the admin can check it
  return BADGES.filter((b) => b.source === "manual").map((b) => ({ ...b, held: held.has(b.key), since: held.get(b.key) ?? null, entries: b.key === "hackathon-participant" ? entries.map((e) => e.title) : [] }));
}

/** For the Admin's student page: the student's One account (if any) and the Hackathon Participant row. Nothing else is shown to an Admin. */
export async function hackathonBadgeFor(studentRef: string) {
  const st = await db.student.findFirst({ where: { OR: [{ id: studentRef }, { studentCode: studentRef }], deletedAt: null }, select: { id: true, fullName: true, studentCode: true } });
  if (!st) return null;
  const m = await db.member.findUnique({ where: { studentId: st.id }, select: { id: true } });
  const row = m ? (await manualBadgesOf(m.id)).find((b) => b.key === "hackathon-participant")! : null;
  return { name: st.fullName, code: st.studentCode, memberId: m?.id ?? null, row };
}

/** The hand-given badges of a student, found from the Skills record's id or code; null when the student has no One account. */
export async function manualBadgesForStudent(studentRef: string) {
  const st = await db.student.findFirst({ where: { OR: [{ id: studentRef }, { studentCode: studentRef }] }, select: { id: true } });
  const m = st ? await db.member.findUnique({ where: { studentId: st.id }, select: { id: true } }) : null;
  return m ? { memberId: m.id, rows: await manualBadgesOf(m.id) } : null;
}
