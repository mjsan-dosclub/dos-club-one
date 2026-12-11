import "server-only";
import { db } from "@/lib/db";
import { addDays, todayInIndia, memberTermEnd, type ChapterLike } from "@/lib/chapter";
import { eventEnd, eventStart } from "@/lib/events/time";
import { fridayStats, isQualified, levelOf, onboardingDone, xpFromQualified, POLICY_VERSION } from "@/lib/friday-progress";
import { evaluateDerived, type BadgeInput, type DerivedBadge, type SkillsSignals } from "@/lib/badges";
import { attendanceOf, contactOf, loadRegistrations } from "./student-sessions";
import { HttpError } from "./http";

// The 52 Fridays numbers for one student (owner decisions DC-251, DC-254). Read only: nothing here changes attendance, certificates or Zoom.
// The window is the student's own 52 weeks: the later of the chapter start and the day they joined, to the chapter end (a direct member:
// 52 weeks from joining). Every non-test Friday session inside it counts. Nothing is counted before launch beyond what is already recorded.

export const FRIDAYS_IN_PROGRAMME = 52;
/** Off until the owner switches it on (DC-254, one environment variable per feature). */
export const fridayProgressEnabled = (env: Record<string, string | undefined> = process.env) => env.ONE_FF_FRIDAYS === "on";

export type WeekState = "qualified" | "attended" | "missed" | "upcoming";
export type FridayProgress = {
  asOf: string; policyVersion: string; chapterName: string | null;
  window: { start: string; end: string; weeks: number };
  stats: ReturnType<typeof fridayStats>;
  xp: ReturnType<typeof levelOf>;
  weeks: { episodeId: number | null; date: string | null; state: WeekState }[];
  certificatesIssued: number;
  derivedBadges: DerivedBadge[];
};

const dayOf = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export async function getFridayProgress(memberId: string, now = new Date()): Promise<FridayProgress> {
  const m = await db.member.findUnique({ where: { id: memberId }, include: { chapter: true } });
  if (!m || m.status === "DEACTIVATED") throw new HttpError(403, "Not allowed");
  const joinedOn = todayInIndia(m.activatedAt ?? m.createdAt);
  const chapter: ChapterLike | null = m.chapter ? { kind: m.chapter.kind, startsOn: dayOf(m.chapter.startsOn), endsOn: dayOf(m.chapter.endsOn), seats: m.chapter.seats } : null;
  let start = joinedOn, end = addDays(joinedOn, 52 * 7 - 1);
  if (chapter && chapter.kind !== "COMMON") { start = chapter.startsOn > joinedOn ? chapter.startsOn : joinedOn; end = memberTermEnd(chapter, joinedOn); }

  const episodes = await db.osfEpisodes.findMany({
    where: { is_test: false, OR: [{ is_active: true }, { is_active: null }], archived_at: null, event_date: { gte: new Date(`${start}T00:00:00Z`), lte: new Date(`${end}T00:00:00Z`) } },
    orderBy: [{ event_date: "asc" }, { id: "asc" }],
  });
  const contact = await contactOf(m.email);
  const regs = contact ? await loadRegistrations(contact.id) : [];
  const regOf = new Map(regs.map((r) => [r.episode_id, r]));
  const certs = await db.certificate.findMany({ where: { memberId, kind: "PARTICIPATION" }, select: { episodeId: true, status: true } });
  const certOf = new Map(certs.map((c) => [c.episodeId, c.status]));

  const opps: BadgeInput[] = episodes.map((e) => {
    const t = { event_date: dayOf(e.event_date), event_time: e.event_time };
    const s = eventStart(t), f = eventEnd(t);
    const held = f !== null ? now.getTime() >= f : t.event_date < todayInIndia(now);
    const reg = regOf.get(e.id);
    const a = reg && held ? attendanceOf(reg) : null;
    const seconds = a?.seconds ?? 0;
    return {
      episodeId: e.id, date: t.event_date, held, seconds, domain: e.domain,
      scheduledSeconds: s !== null && f !== null && f > s ? (f - s) / 1000 : 3600,
      attended: a?.status === "present" || a?.status === "partial",
      qualified: held && !!reg && isQualified(seconds, certOf.get(e.id) === "REVOKED"),
    };
  });
  const stats = fridayStats(opps);
  const sk: SkillsSignals = { hasTargetRole: false, skillsRated: 0, hackathonEntries: 0, signedUp: m.status === "ACTIVE" && !!m.activatedAt }; // Welcome: the student has signed in (DC-262)
  if (m.studentId) { // the Skills record, if the student has one (DC-259)
    const [st, rated, hacks] = await Promise.all([
      db.student.findUnique({ where: { id: m.studentId }, select: { targetRoleId: true } }),
      db.studentSkill.count({ where: { studentId: m.studentId, selfLevel: { gt: 0 } } }),
      db.studentAccomplishment.count({ where: { studentId: m.studentId, type: "HACKATHON" } }),
    ]);
    Object.assign(sk, { hasTargetRole: !!st?.targetRoleId, skillsRated: rated, hackathonEntries: hacks });
  }
  const weeks: FridayProgress["weeks"] = opps.slice(0, FRIDAYS_IN_PROGRAMME).map((o) => ({
    episodeId: o.episodeId, date: o.date, state: !o.held ? "upcoming" : o.qualified ? "qualified" : o.attended ? "attended" : "missed",
  }));
  while (weeks.length < FRIDAYS_IN_PROGRAMME) weeks.push({ episodeId: null, date: null, state: "upcoming" });
  return {
    asOf: now.toISOString(), policyVersion: POLICY_VERSION, chapterName: m.chapter && m.chapter.kind !== "COMMON" ? m.chapter.name : null, window: { start, end, weeks: FRIDAYS_IN_PROGRAMME },
    stats, xp: levelOf(xpFromQualified(stats.qualified, onboardingDone(sk.hasTargetRole, sk.skillsRated))), weeks,
    derivedBadges: evaluateDerived(opps, sk),
    certificatesIssued: certs.filter((c) => c.status === "ISSUED" && opps.some((o) => o.episodeId === c.episodeId)).length,
  };
}
