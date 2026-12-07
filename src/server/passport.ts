import "server-only";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { studentAccess, todayInIndia } from "@/lib/chapter";
import { earnsCertificate } from "@/lib/certificate";
import { isPassportId, newPassportId, PASSPORT_STEPS, passportChoicesSchema, SKILL_LABELS, speakerLine, type PassportStatus, type PassportStepKey } from "@/lib/passport";
import { hit } from "./auth/rate-limit";
import { HttpError } from "./http";
import { listSessions, type SessionRow } from "./student-sessions";

// The Passport (DC-121 to DC-123): an honest sheet made from live data. The page is always readable; the PDF is gated on the required sections.

const ymd = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);

type MemberForStatus = { status: "INVITED" | "ACTIVE" | "DEACTIVATED"; expiresOn?: Date | null; chapter: { kind: "COLLEGE" | "COMMON"; startsOn: Date; endsOn: Date; seats: number | null; suspendedAt: Date | null; deletedAt: Date | null } | null };

/** Active, Deactivated or Expired, read live each time. Deactivated: the member (or their chapter) was switched off. Expired: the chapter term has ended. */
export function passportStatusOf(m: MemberForStatus, now = new Date()): PassportStatus {
  if (m.status === "DEACTIVATED" || m.chapter?.deletedAt || m.chapter?.suspendedAt) return "deactivated";
  if (m.expiresOn && todayInIndia(now) >= ymd(m.expiresOn)!) return "expired";
  if (!m.chapter) return "active";
  const a = studentAccess({ kind: m.chapter.kind, startsOn: ymd(m.chapter.startsOn)!, endsOn: ymd(m.chapter.endsOn)!, seats: m.chapter.seats, suspended: false }, todayInIndia(now));
  return a.ok ? "active" : "expired";
}

/** The Passport ID is made once per student and never reused: a unique column, retried on the (very rare) clash. */
export async function ensurePassportCard(memberId: string) {
  const have = await db.passportCard.findUnique({ where: { memberId } });
  if (have) return have;
  for (let i = 0; i < 8; i++) {
    try {
      return await db.passportCard.create({ data: { memberId, passportId: newPassportId() } });
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
      const again = await db.passportCard.findUnique({ where: { memberId } }); // a second tab won the race
      if (again) return again;
    }
  }
  throw new HttpError(500, "Could not make a Passport ID. Try again.");
}

// ---- public check (board 88): only the status, the ID and the issue date ----
export type PassportCheck = { state: "limited" } | { state: "not_found" } | { state: "found"; status: PassportStatus; passportId: string; issuedAt: string };
export type PassportFound = { status: PassportStatus; passportId: string; issuedAt: string };
/** The read alone (no limiter): used by the JSON route, which has its own guard. */
export async function lookupPassport(key: string, now = new Date()): Promise<PassportFound | null> {
  if (!isPassportId(key)) return null;
  const c = await db.passportCard.findUnique({ where: { passportId: key }, include: { member: { select: { status: true, expiresOn: true, chapter: true } } } });
  return c ? { status: passportStatusOf(c.member, now), passportId: c.passportId, issuedAt: c.issuedAt.toISOString() } : null;
}
export async function checkPassport(id: string, ip: string, now = new Date()): Promise<PassportCheck> {
  if (!(await hit(`passport-check:${ip}`, 30, 60_000, now))) return { state: "limited" };
  const f = await lookupPassport(id.trim().toUpperCase(), now);
  return f ? { state: "found", ...f } : { state: "not_found" };
}

// ---- the page ----
/** Sessions of 40 minutes or more only (the certificate rule). Partial, pending, absent and missing records are not shown (rule 5). */
export const passportSessions = (rows: SessionRow[]) => rows.filter((r) => !r.upcoming && earnsCertificate(r.seconds));

const monthYear = (d: Date | null) => (d ? d.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }) : null);

export async function getPassport(memberId: string, now = new Date()) {
  const m = await db.member.findUnique({ where: { id: memberId }, include: { chapter: true } });
  if (!m) throw new HttpError(404, "Not found");
  const status = passportStatusOf(m, now);
  const card = await ensurePassportCard(memberId);
  const student = m.studentId
    ? await db.student.findUnique({
        where: { id: m.studentId },
        select: {
          linkedinUrl: true, githubUrl: true,
          chapter: { select: { name: true } }, degree: { select: { name: true } }, department: { select: { name: true } },
          skills: { select: { skillCode: true, selfLevel: true, verifiedLevel: true, skill: { select: { name: true, isActive: true } } } },
          accomplishments: { where: { type: "HACKATHON" }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], select: { id: true, title: true, description: true, date: true } },
          internshipAssignments: { where: { status: { not: "WITHDRAWN" } }, select: { program: { select: { title: true, code: true, startDate: true, durationValue: true, durationUnit: true } } } },
        },
      })
    : null;

  const sessionRows = status === "deactivated" ? [] : passportSessions(await listSessions(memberId, now.getTime()));
  const certs = await db.certificate.findMany({ where: { memberId, kind: "PARTICIPATION", status: "ISSUED" }, orderBy: { sessionDate: "desc" } });
  const episodes = await db.osfEpisodes.findMany({ where: { id: { in: certs.map((c) => c.episodeId) } }, select: { id: true, title: true, presenter_name: true, presenter_designation: true } });
  const ep = new Map(episodes.map((e) => [e.id, e]));
  const certOf = new Map(certs.map((c) => [c.episodeId, c.certificateId]));

  const skills = (student?.skills ?? [])
    .filter((k) => k.skill.isActive && (k.selfLevel > 0 || k.verifiedLevel != null))
    .map((k) => (k.verifiedLevel != null
      ? { code: k.skillCode, name: k.skill.name, label: SKILL_LABELS.verified, source: "Skills → Internships" }
      : { code: k.skillCode, name: k.skill.name, label: SKILL_LABELS.self, source: "Skills → My profile" }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const educationDone = !!(m.degreeId && m.departmentId && m.courseStartYear && m.passOutYear);
  const done: Record<PassportStepKey, boolean> = {
    education: educationDone, skills: skills.length > 0, linkedin: !!student?.linkedinUrl, github: !!student?.githubUrl, certificate: certs.length > 0,
  };
  const checklist = PASSPORT_STEPS.map((s) => ({ key: s.key, label: s.label, href: s.href, done: done[s.key] }));
  const complete = checklist.every((s) => s.done);

  return {
    status,
    passportId: card.passportId,
    issuedAt: card.issuedAt.toISOString(),
    header: {
      name: m.certificateName ?? m.name,
      college: m.chapter?.kind === "COLLEGE" ? m.chapter.name : (m.college ?? student?.chapter?.name ?? null),
      degree: student?.degree.name ?? null,
      department: student?.department.name ?? null,
      year: m.yearOfStudy ?? null,
      memberSince: ymd(m.activatedAt ?? m.createdAt),
      chapterName: m.chapter?.name ?? "DOS Club",
      validUntil: ymd(m.chapter?.endsOn),
    },
    counters: { sessions: sessionRows.length, certificates: certs.length, skills: skills.length, hackathons: student?.accomplishments.length ?? 0, internships: student?.internshipAssignments.length ?? 0 },
    sessions: sessionRows.map((r) => ({ id: r.id, title: `EP ${r.episode_number ?? ""}${r.title ? ` · ${r.title}` : ""}`.trim(), date: r.event_date, status: "Present", certificateId: certOf.get(r.id) ?? null })),
    skills,
    certificates: certs.map((c) => ({ certificateId: c.certificateId, session: c.certificateTitle, speaker: speakerLine(ep.get(c.episodeId)?.presenter_name, ep.get(c.episodeId)?.presenter_designation) })),
    hackathons: (student?.accomplishments ?? []).map((a) => ({ id: a.id, title: a.title, role: a.description?.slice(0, 80) ?? "", date: monthYear(a.date) })),
    internships: (student?.internshipAssignments ?? []).map((a) => ({ title: a.program.title, programme: a.program.code, period: a.program.startDate ? `From ${monthYear(a.program.startDate)}, ${a.program.durationValue} ${a.program.durationUnit.toLowerCase()}` : "Dates to be announced" })),
    contact: {
      linkedin: student?.linkedinUrl ?? null,
      github: student?.githubUrl ?? null,
      email: { value: m.email, shown: card.showEmail },
      mobile: { value: m.mobile, shown: card.showMobile },
    },
    checklist,
    canDownload: complete && status === "active",
  };
}
export type Passport = Awaited<ReturnType<typeof getPassport>>;

/** The student's one choice: which optional contact details appear on the PDF (default off). */
export async function savePassportChoices(memberId: string, raw: unknown) {
  const r = passportChoicesSchema.safeParse(raw);
  if (!r.success) throw new HttpError(422, r.error.issues[0]?.message ?? "Invalid input");
  await ensurePassportCard(memberId);
  await db.passportCard.update({ where: { memberId }, data: r.data });
  return r.data;
}
