import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { BULK_CONFIRM_ABOVE, PAGE_STEP, typedWords } from "@/lib/college-students";
import { canEnrol, todayInIndia } from "@/lib/chapter";
import { toCsv } from "@/lib/csv-export";
import { dayLabel } from "@/lib/student-sessions";
import { profileComplete } from "@/lib/validation/member";
import { audit } from "./audit";
import type { SessionAdmin } from "./auth/session";
import { attendanceFor, sessionLabel, termSessions, type CellStatus } from "./college-attendance";
import { HttpError } from "./http";
import { like, scope, used } from "./seats";

// The Students page of the College admin (boards 89 and 90, DC-150, DC-151). Every query starts from the signed-in admin's own chapter (scope):
// a student id from another chapter is "not found". No phone, no private notes, no way to edit skills.

type Meta = { ip?: string; userAgent?: string | null };
export type CollegeStatus = "active" | "invited" | "bounced" | "deactivated";

export { BULK_CONFIRM_ABOVE, PAGE_STEP, typedWords };

export const collegeStudentsQuery = z.object({
  q: z.string().trim().max(150).optional(),
  status: z.enum(["active", "invited", "bounced", "deactivated"]).optional(),
  flag: z.boolean().optional(),
  n: z.number().int().min(PAGE_STEP).max(500).default(PAGE_STEP),
});
export type CollegeStudentsQuery = z.input<typeof collegeStudentsQuery>;

/**
 * The Review flag (board 89): the platform's account-sharing check, which only Super Admin may clear.
 * TODO(QUESTION) OQ-99: no account-sharing data exists in the database yet (scenarios C02 impossible travel). Until the owner says where it is stored, nobody is flagged.
 */
const reviewFlagged = (_memberId: string) => false;

const statusOf = (m: { status: "INVITED" | "ACTIVE" | "DEACTIVATED"; emailMessages: { status: string }[] }): CollegeStatus =>
  m.status === "ACTIVE" ? "active" : m.status === "DEACTIVATED" ? "deactivated" : m.emailMessages[0]?.status === "BOUNCED" ? "bounced" : "invited";

export type CollegeRow = {
  id: string; name: string; email: string; year: string | null; status: CollegeStatus;
  attended: number | null; held: number; percent: number | null; certificates: number; skills: number | null; flagged: boolean;
};

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);

export async function loadRows(chapterId: string, startsOn: Date, now: number) {
  const members = await db.member.findMany({
    where: { chapterId }, orderBy: [{ name: "asc" }],
    include: { emailMessages: { where: { kind: "invite" }, orderBy: { createdAt: "desc" }, take: 1 } },
  });
  const sessions = await termSessions({ startsOn }, now);
  const held = sessions.filter((s) => s.kind === "held");
  const att = await attendanceFor(members.filter((m) => m.status === "ACTIVE" || m.status === "DEACTIVATED").map((m) => ({ id: m.id, email: m.email })), sessions);
  const certs = await db.certificate.groupBy({ by: ["memberId"], where: { memberId: { in: members.map((m) => m.id) }, kind: "PARTICIPATION", status: "ISSUED" }, _count: { _all: true } });
  const certOf = new Map(certs.map((c) => [c.memberId, c._count._all]));
  const studentIds = members.map((m) => m.studentId).filter((x): x is string => !!x);
  const students = studentIds.length ? await db.student.findMany({ where: { id: { in: studentIds } }, select: { id: true, skills: { select: { selfLevel: true, verifiedLevel: true, skill: { select: { isActive: true } } } } } }) : [];
  const skillsOf = new Map(students.map((s) => [s.id, s.skills.filter((k) => k.skill.isActive && (k.selfLevel > 0 || k.verifiedLevel != null)).length]));
  const rows = members.map((m): CollegeRow => {
    const status = statusOf(m);
    const mine = att.get(m.id);
    const attended = mine ? held.filter((s) => mine.get(s.id)?.status === "present").length : null;
    return {
      id: m.id, name: m.name, email: m.email, year: m.yearOfStudy, status,
      attended: status === "invited" || status === "bounced" ? null : attended, held: held.length, percent: attended == null ? null : pct(attended, held.length),
      certificates: certOf.get(m.id) ?? 0, skills: m.studentId ? (skillsOf.get(m.studentId) ?? 0) : null, flagged: reviewFlagged(m.id),
    };
  });
  return rows;
}

const matches = (r: CollegeRow, q: z.output<typeof collegeStudentsQuery>) => {
  const s = (q.q ?? "").toLowerCase();
  return (!s || `${r.name} ${r.email}`.toLowerCase().includes(s)) && (!q.status || r.status === q.status) && (!q.flag || r.flagged);
};

export type CollegeStudents = {
  chapterName: string; rows: CollegeRow[]; total: number; shown: number; chapterSize: number;
  counts: { all: number; active: number; invited: number; bounced: number; deactivated: number; flagged: number };
};

export async function listCollegeStudents(actor: SessionAdmin, raw: CollegeStudentsQuery = {}, now = Date.now()): Promise<CollegeStudents> {
  const ch = await scope(actor, { readOnly: true });
  const q = collegeStudentsQuery.parse(raw);
  const all = await loadRows(ch.id, ch.startsOn, now);
  const hit = all.filter((r) => matches(r, q));
  const count = (s: CollegeStatus) => all.filter((r) => r.status === s).length;
  return {
    chapterName: ch.name, rows: hit.slice(0, q.n), total: hit.length, shown: Math.min(q.n, hit.length), chapterSize: all.length,
    counts: { all: all.length, active: count("active"), invited: count("invited"), bounced: count("bounced"), deactivated: count("deactivated"), flagged: all.filter((r) => r.flagged).length },
  };
}

export type CollegeStudentDetail = {
  id: string; name: string; email: string; status: CollegeStatus; flagged: boolean;
  degreeDepartment: string | null; year: string | null; joined: string; attended: number; held: number; percent: number | null; certificates: number;
  skills: number; verified: number; hackathons: number; profileComplete: boolean; linkedin: string | null; github: string | null;
  attendance: { session: string; status: CellStatus; date: string }[];
  canReactivate: boolean; reactivateNote: string | null;
};

const ymd = (d: Date) => d.toISOString().slice(0, 10);
const longDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export async function getCollegeStudent(actor: SessionAdmin, memberId: string, now = new Date()): Promise<CollegeStudentDetail> {
  const ch = await scope(actor, { readOnly: true });
  const m = await db.member.findFirst({ where: { id: memberId, chapterId: ch.id }, include: { emailMessages: { where: { kind: "invite" }, orderBy: { createdAt: "desc" }, take: 1 } } });
  if (!m) throw new HttpError(404, "Student not found");
  const sessions = await termSessions({ startsOn: ch.startsOn }, now.getTime());
  const past = sessions.filter((s) => s.kind !== "upcoming");
  const att = (await attendanceFor([{ id: m.id, email: m.email }], sessions)).get(m.id)!;
  const held = past.filter((s) => s.kind === "held");
  const attended = held.filter((s) => att.get(s.id)?.status === "present").length;
  const student = m.studentId
    ? await db.student.findUnique({
        where: { id: m.studentId },
        select: { linkedinUrl: true, githubUrl: true, skills: { select: { selfLevel: true, verifiedLevel: true, skill: { select: { isActive: true } } } }, accomplishments: { where: { type: "HACKATHON" }, select: { id: true } } },
      })
    : null;
  const skills = (student?.skills ?? []).filter((k) => k.skill.isActive && (k.selfLevel > 0 || k.verifiedLevel != null));
  const [degree, dept] = await Promise.all([m.degreeId ? db.degree.findUnique({ where: { id: m.degreeId } }) : null, m.departmentId ? db.department.findUnique({ where: { id: m.departmentId } }) : null]);
  const certificates = await db.certificate.count({ where: { memberId: m.id, kind: "PARTICIPATION", status: "ISSUED" } });
  const status = statusOf(m);
  let reactivateNote: string | null = null;
  if (status === "deactivated") {
    const c = canEnrol(like(ch), await used(db, ch.id), todayInIndia(now));
    if (!c.ok) reactivateNote = c.reason === "no_free_seat" ? "No free seat. Free one first." : c.reason === "chapter_suspended" ? "This chapter is suspended." : "This chapter has ended.";
    else if (!m.activatedAt) reactivateNote = "This student never joined. Add them again from Seats.";
  }
  return {
    id: m.id, name: m.name, email: m.email, status, flagged: reviewFlagged(m.id),
    degreeDepartment: [degree?.name, dept?.name].filter(Boolean).join(" ") || null, year: m.yearOfStudy, joined: longDate(m.activatedAt ?? m.createdAt),
    attended, held: held.length, percent: pct(attended, held.length), certificates, skills: skills.length, verified: skills.filter((k) => k.verifiedLevel != null).length,
    hackathons: student?.accomplishments.length ?? 0, profileComplete: profileComplete(m), linkedin: student?.linkedinUrl ?? null, github: student?.githubUrl ?? null,
    attendance: past.map((s) => ({ session: sessionLabel(s), status: att.get(s.id)?.status ?? "not_synced", date: dayLabel(s.date) })),
    canReactivate: status === "deactivated" && reactivateNote === null, reactivateNote,
  };
}

/** One student or many. More than 5 needs the exact typed words and tells Super Admin. All ids must be in the admin's own chapter or nothing changes. */
export async function deactivateStudents(actor: SessionAdmin, rawIds: unknown, typed: unknown, meta: Meta) {
  const ch = await scope(actor);
  const ids = [...new Set(z.array(z.string().min(1).max(64)).min(1).max(500).parse(rawIds))];
  if (ids.length > BULK_CONFIRM_ABOVE && typed !== typedWords(ids.length)) throw new HttpError(422, `Type ${typedWords(ids.length)} to confirm.`);
  const rows = await db.member.findMany({ where: { id: { in: ids }, chapterId: ch.id } });
  if (rows.length !== ids.length) throw new HttpError(404, "Student not found");
  if (rows.some((m) => m.status === "DEACTIVATED")) throw new HttpError(409, "A selected student is already deactivated.");
  await db.$transaction(async (tx) => {
    for (const m of rows) {
      await tx.member.update({ where: { id: m.id }, data: { status: "DEACTIVATED", deactivatedAt: new Date() } }); // soft delete: record and certificates stay
      await tx.invite.deleteMany({ where: { memberId: m.id } });
      await tx.memberSession.deleteMany({ where: { memberId: m.id } }); // signed out at once
      await audit(tx, { actorId: actor.id, action: "college.deactivate", entity: "member", entityId: m.id, before: { status: m.status }, after: { status: "DEACTIVATED" }, ip: meta.ip, userAgent: meta.userAgent });
    }
    // TODO(QUESTION) OQ-100: Super Admin must be alerted when more than 5 are deactivated at once (S11), but the seven notification types are final (DC-105). The audit row is the alert until the owner adds a type.
    if (ids.length > BULK_CONFIRM_ABOVE) await audit(tx, { actorId: actor.id, action: "college.deactivate_bulk", entity: "chapter", entityId: ch.id, after: { count: ids.length }, ip: meta.ip, userAgent: meta.userAgent });
  });
  return { count: ids.length, superAdminAlerted: ids.length > BULK_CONFIRM_ABOVE };
}

/** Allowed in the same term while a seat is free. The term does not restart (the chapter dates stay). */
export async function reactivateStudent(actor: SessionAdmin, memberId: string, meta: Meta, now = new Date()) {
  const ch = await scope(actor);
  const m = await db.member.findFirst({ where: { id: memberId, chapterId: ch.id } });
  if (!m) throw new HttpError(404, "Student not found");
  if (m.status !== "DEACTIVATED") throw new HttpError(409, "Only a deactivated student can be reactivated.");
  if (!m.activatedAt) throw new HttpError(409, "This student never joined. Add them again from Seats.");
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM one.chapters WHERE id = ${ch.id} FOR UPDATE`; // two admins cannot both take the last seat
    const c = canEnrol(like(ch), await used(tx, ch.id), todayInIndia(now));
    if (!c.ok) throw new HttpError(409, c.reason === "no_free_seat" ? "No free seat. Free one first." : c.reason === "chapter_suspended" ? "This chapter is suspended." : "This chapter has ended.");
    await tx.member.update({ where: { id: m.id }, data: { status: "ACTIVE", deactivatedAt: null } });
    await audit(tx, { actorId: actor.id, action: "college.reactivate", entity: "member", entityId: m.id, before: { status: "DEACTIVATED" }, after: { status: "ACTIVE" }, ip: meta.ip, userAgent: meta.userAgent });
  });
}

/** TODO(QUESTION) OQ-101: the watermark wording is mine; the owner asked for "logged and watermarked" (X11) without giving the words. */
export const watermark = (who: string, chapter: string, now: Date) =>
  `Exported by ${who} for ${chapter} on ${now.toLocaleString("en-GB", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST. DOS Club One. For your college only.`;

/** CSV of the filtered list, or of the chosen ids. Includes emails (DC-151). Logged with who and when. */
export async function collegeStudentsCsv(actor: SessionAdmin, raw: CollegeStudentsQuery, ids: string[] | undefined, meta: Meta, now = new Date()): Promise<string> {
  const ch = await scope(actor, { readOnly: true });
  const q = collegeStudentsQuery.parse({ ...raw, n: 500 });
  let rows = (await loadRows(ch.id, ch.startsOn, now.getTime())).filter((r) => matches(r, q));
  if (ids) {
    const want = new Set(ids);
    rows = rows.filter((r) => want.has(r.id));
    if (rows.length !== want.size) throw new HttpError(404, "Student not found");
  }
  await audit(db, { actorId: actor.id, action: "college.export", entity: "chapter", entityId: ch.id, after: { what: "students", rows: rows.length, selected: !!ids }, ip: meta.ip, userAgent: meta.userAgent });
  const body = toCsv(
    ["Name", "Email", "Year", "Status", "Attended", "Sessions held", "Attendance %", "Certificates", "Skills added", "Review flag"],
    rows.map((r) => [r.name, r.email, r.year, r.status, r.attended ?? "", r.held, r.percent ?? "", r.certificates, r.skills ?? "", r.flagged ? "Possible account sharing" : "None"]),
  );
  return body + toCsv([watermark(`${actor.name} (${actor.email})`, ch.name, now)], []);
}
