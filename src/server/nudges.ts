import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { HttpError } from "./http";
import { getProfile } from "./profile";
import { listSessions } from "./student-sessions";

// In-app nudges for students (N06, DC-074). Nothing is sent: the rules run when the student opens Home or My record,
// and each nudge is stored once per (member, key), so it never repeats, even after it is dismissed.
// Copy is plain and provisional (owner to review in beta).

export const RECENT_DAYS = 14; // a project, internship or session older than this no longer prompts a nudge (provisional)
export const PROFILE_REMINDER_DAYS = 7; // SCOPE N06: one reminder after 7 days of an incomplete profile
export const MAX_SHOWN = 5;

type Draft = { kind: string; key: string; title: string; body: string; href: string; meta?: Prisma.InputJsonValue };
const DAY = 86_400_000;
const list = (names: string[]) => (names.length <= 3 ? names.join(", ") : `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`);

async function skillNames(codes: string[]) {
  const rows = codes.length ? await db.ontSkill.findMany({ where: { code: { in: codes }, isActive: true }, select: { code: true, name: true } }) : [];
  return new Map(rows.map((r) => [r.code, r.name]));
}

/** Work out which nudges this student should have now and store the new ones. Safe to run on every page view. */
export async function ensureNudges(memberId: string, now = Date.now()): Promise<void> {
  const m = await db.member.findUnique({ where: { id: memberId }, select: { status: true, studentId: true, createdAt: true, registeredAt: true } });
  if (!m || m.status === "DEACTIVATED" || !m.studentId || !m.registeredAt) return;
  const profile = await getProfile(m.studentId).catch(() => null);
  if (!profile) return;
  const drafts: Draft[] = [];
  const recent = now - RECENT_DAYS * DAY;

  // A new role added to the career map after the student joined.
  for (const r of await db.ontRole.findMany({ where: { isActive: true, createdAt: { gt: m.createdAt } }, orderBy: { createdAt: "desc" }, take: 3, select: { id: true, name: true } })) {
    drafts.push({ kind: "NEW_ROLE", key: `role:${r.id}`, title: `New role: ${r.name}`, body: "This role was added to the career map. See which skills it needs.", href: "/student/career-plan" });
  }

  // New skills on the student's target role. The skills known when the role was first seen are kept in a hidden row.
  const target = profile.targetRole;
  if (target?.isActive) {
    const codes = profile.gap.rows.map((r) => r.code).sort();
    const baseKey = `target:${target.id}`;
    const base = await db.nudge.findUnique({ where: { memberId_key: { memberId, key: baseKey } } });
    if (!base) {
      await db.nudge.create({ data: { memberId, kind: "TARGET_ROLE", key: baseKey, title: target.name, body: "", href: "/student/career-plan", meta: { codes }, dismissedAt: new Date(now) } }).catch(() => null);
    } else {
      const known = new Set(((base.meta as { codes?: string[] } | null)?.codes) ?? []);
      const added = codes.filter((c) => !known.has(c));
      if (added.length) {
        const names = await skillNames(added);
        drafts.push({ kind: "ROLE_SKILLS", key: `roleskills:${target.id}:${added.join(",")}`, title: `New skill for ${target.name}`, body: `${target.name} now needs ${list(added.map((c) => names.get(c) ?? c))}. Rate yourself on ${added.length === 1 ? "it" : "them"}.`, href: "/student/career-plan" });
        await db.nudge.update({ where: { id: base.id }, data: { meta: { codes } } });
      }
    }
  }

  // A project or internship added recently: suggest rating the skills it maps to.
  const added = async (kind: "PROJECT_ADDED" | "INTERNSHIP_ADDED", rows: { id: string; title: string; skillCodes: string[]; createdAt?: string }[]) => {
    const all = await skillNames([...new Set(rows.flatMap((r) => r.skillCodes))]);
    for (const r of rows) {
      const names = r.skillCodes.map((c) => all.get(c)).filter((n): n is string => !!n);
      drafts.push({
        kind, key: `${kind === "PROJECT_ADDED" ? "project" : "internship"}:${r.id}`, title: `You added ${r.title}`,
        body: names.length ? `Rate yourself on the skills you used: ${list(names)}.` : "Add the skills you used so they count toward your career plan.",
        href: names.length ? "/student/career-plan" : "/student/profile",
      });
    }
  };
  const fresh = await db.studentProject.findMany({ where: { studentId: m.studentId, createdAt: { gt: new Date(recent) } }, select: { id: true, title: true, skillCodes: true } });
  await added("PROJECT_ADDED", fresh);
  const freshInternships = await db.studentInternship.findMany({ where: { studentId: m.studentId, createdAt: { gt: new Date(recent) } }, select: { id: true, organisation: true, role: true, skillCodes: true } });
  await added("INTERNSHIP_ADDED", freshInternships.map((i) => ({ id: i.id, title: `${i.role} at ${i.organisation}`, skillCodes: i.skillCodes })));

  // A Friday session the student has just finished and attended.
  for (const s of await listSessions(memberId, now).catch(() => [])) {
    if (s.upcoming || (s.status !== "present" && s.status !== "partial")) continue;
    if (Date.parse(`${s.event_date}T23:59:59+05:30`) < recent) continue;
    drafts.push({ kind: "SESSION_DONE", key: `session:${s.id}`, title: `You attended ${s.title ?? "the session"}`, body: "Add what you learned to your profile: a skill, a project or a certificate.", href: "/student/profile" });
  }

  // One reminder when the profile is still incomplete after 7 days.
  if (profile.completeness < 100 && now - m.registeredAt.getTime() > PROFILE_REMINDER_DAYS * DAY) {
    drafts.push({ kind: "PROFILE_INCOMPLETE", key: "profile-incomplete", title: "Finish your profile", body: `Your profile is ${profile.completeness}% complete. A complete profile makes your career plan more useful.`, href: "/student/profile" });
  }

  if (drafts.length) await db.nudge.createMany({ data: drafts.map((d) => ({ memberId, ...d })), skipDuplicates: true });
}

export type NudgeRow = { id: string; kind: string; title: string; body: string; href: string; createdAt: string };

/** The student's open nudges, newest first. Runs the rules first. */
export async function listNudges(memberId: string, now = Date.now()): Promise<NudgeRow[]> {
  await ensureNudges(memberId, now).catch(() => undefined); // a failing rule must never break the page
  const rows = await db.nudge.findMany({ where: { memberId, dismissedAt: null, kind: { not: "TARGET_ROLE" } }, orderBy: { createdAt: "desc" }, take: MAX_SHOWN });
  return rows.map((r) => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, href: r.href, createdAt: r.createdAt.toISOString() }));
}

/** Everything on the Notifications page: open ones first, then the last cleared ones. */
export async function listAllNudges(memberId: string, limit = 50): Promise<{ open: NudgeRow[]; cleared: NudgeRow[] }> {
  await ensureNudges(memberId).catch(() => undefined);
  const base = { memberId, kind: { not: "TARGET_ROLE" } } as const;
  const [open, cleared] = await Promise.all([
    db.nudge.findMany({ where: { ...base, dismissedAt: null }, orderBy: { createdAt: "desc" }, take: limit }),
    db.nudge.findMany({ where: { ...base, dismissedAt: { not: null } }, orderBy: { dismissedAt: "desc" }, take: 20 }),
  ]);
  const row = (r: (typeof open)[number]): NudgeRow => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, href: r.href, createdAt: r.createdAt.toISOString() });
  return { open: open.map(row), cleared: cleared.map(row) };
}

/** How many open nudges the student has (the bell count). */
export const countOpenNudges = (memberId: string) => db.nudge.count({ where: { memberId, dismissedAt: null, kind: { not: "TARGET_ROLE" } } });

/** Clear every open nudge of this student. Returns how many were cleared. */
export async function dismissAllNudges(memberId: string): Promise<number> {
  const r = await db.nudge.updateMany({ where: { memberId, dismissedAt: null, kind: { not: "TARGET_ROLE" } }, data: { dismissedAt: new Date() } });
  return r.count;
}

/** Dismiss one of your own nudges. */
export async function dismissNudge(memberId: string, id: string): Promise<void> {
  const r = await db.nudge.updateMany({ where: { id, memberId, dismissedAt: null }, data: { dismissedAt: new Date() } });
  if (r.count === 0) throw new HttpError(404, "Nudge not found");
}
