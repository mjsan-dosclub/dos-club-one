import { db } from "@/lib/db";
import { profileComplete } from "@/lib/validation/member";
import { ensureStudentForMember } from "@/server/member-student";
import { listNudges } from "@/server/nudges";
import { getProfile } from "@/server/profile";
import { studentPrograms } from "@/server/internships";
import { listSessions } from "@/server/student-sessions";

const origin = () => (process.env.APP_ORIGIN ?? "").replace(/\/$/, "");

/** Boards M14 to M17 (Skills) for the phone: one payload for the four tabs, from the same sources as the web pages (getProfile, listNudges, studentPrograms). Read only; edits stay on the website (DC-300). Null when the member has not finished the first-time profile (the web sends them to finish it). */
export async function mobileSkills(memberId: string, now = new Date()) {
  const m = await db.member.findUnique({ where: { id: memberId }, select: { registeredAt: true, mobile: true, college: true, courseStartYear: true, passOutYear: true, degreeId: true, departmentId: true } });
  if (!m || !profileComplete(m)) return null;
  const studentId = await ensureStudentForMember(memberId);
  const [profile, nudges, levels, sessions, programs] = await Promise.all([
    getProfile(studentId),
    listNudges(memberId, now.getTime()),
    db.ontLevel.findMany({ orderBy: { n: "asc" }, select: { n: true, name: true } }),
    listSessions(memberId, now.getTime()).catch(() => []),
    studentPrograms(studentId),
  ]);
  const lvl = (n: number) => levels.find((l) => l.n === n)?.name ?? `L${n}`;
  const g = profile.gap;
  const pct = Math.round(g.share * 100);
  const t = profile.targetRole;
  const avg = g.rows.length ? Math.round(g.rows.reduce((n, r) => n + r.current, 0) / g.rows.length) : 0;
  const sec = (keys: string[]) => {
    const rows = profile.sections.filter((x) => keys.includes(x.key));
    const total = rows.reduce((n, x) => n + x.weight, 0) || 1;
    return Math.round((rows.reduce((n, x) => n + x.score * x.weight, 0) / total) * 100);
  };
  const rated = Object.values(profile.ratings).filter((r) => r.self > 0 || r.verified != null).length;
  const row = (id: string, title: string, sub: string, keys: string[], verb: string, count: number | null) => ({ id, title, sub, percent: sec(keys), count, verb });
  return {
    webUrl: `${origin()}/student`,
    newRoles: nudges.filter((n) => n.kind === "NEW_ROLE").length,
    suggested: nudges.filter((n) => n.kind !== "NEW_ROLE").map((n) => ({ id: n.id, title: n.title, body: n.body })),
    target: t ? { name: t.name, percent: pct, met: g.met, total: g.total, gaps: g.rows.filter((r) => r.gap > 0).length } : null,
    mySkills: [
      ...g.rows.map((r) => ({ name: r.name, level: r.current > 0 ? lvl(r.current) : null })),
      ...profile.otherSkills.map((k) => ({ name: k.name, level: lvl(k.verified ?? k.self) })),
    ],
    completeness: profile.completeness,
    sections: [
      row("personal", "Personal details", "Name, contact, location", ["personal"], "Edit", null),
      row("about", "Headline & summary", "Your one-line pitch and summary", ["headline", "summary"], "Edit", null),
      row("education", "Education", "Degree, college, year", ["education"], "Edit", null),
      row("skills", "Skills", "Skills and levels from the ontology", ["skills"], "Edit", rated),
      row("projects", "Projects", "What you built", ["projects"], "Add project", profile.projects.length),
      row("internships", "Internships", "Where you worked", ["internships"], "Add internship", profile.internships.length),
      row("certifications", "Certifications", "Courses and credentials", ["certifications"], "Add", profile.certifications.length),
      row("accomplishments", "Accomplishments", "Awards and achievements", ["accomplishments"], "Add", profile.accomplishments.length),
      row("tools", "Tools", "Software you use", ["skills"], "Add", profile.tools.length),
      { id: "resume", title: "Resume", sub: "Upload or build a resume", percent: profile.resume ? 100 : 0, count: null, verb: "Upload" },
    ],
    career: {
      gaps: g.rows.filter((r) => r.gap > 0).map((r) => ({ code: r.code, name: r.name, needed: lvl(r.required), you: r.current > 0 ? lvl(r.current) : null, neededLevel: r.required, youLevel: r.current })),
      levels: levels.map((l) => ({ n: l.n, name: l.name })),
      roadmap: (t?.roadmap ?? []).map((r) => ({ text: r.whatYouDo, done: r.levelNum <= avg })),
      // Recommended sessions: the next two upcoming sessions, as on the web (its OQ-147: the board gives no rule).
      sessions: sessions.filter((s) => s.upcoming).reverse().slice(0, 2).map((s) => ({ id: s.id, episode: s.episode_number, title: s.title })),
    },
    internships: programs.map((p) => {
      const shown = p.grid.cells.filter((c) => c.weekNo <= Math.max(p.currentWeek, 1) && p.program.startDate).reverse();
      return {
        id: p.assignmentId,
        title: p.program.title,
        company: p.program.companyName,
        mentor: p.program.mentorName || null,
        week: p.currentWeek,
        weeks: p.program.weeks,
        startDate: p.program.startDate,
        weeklyReports: shown.map((c) => {
          const r = p.reports.find((x) => x.weekNo === c.weekNo);
          return { weekNo: c.weekNo, state: c.state, due: c.due, feedback: r?.reviewNote ?? null };
        }),
      };
    }),
  };
}
