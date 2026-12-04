import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import type { AttendanceStatus } from "@/lib/event-attendance";
import { eventEnd } from "@/lib/events/time";
import { attendanceOf } from "./student-sessions";

// What the College admin screens read (DC-150, DC-151): the sessions of one chapter's term and what each of its students did in them.
// Rules: Present from 30 min, Partial 10 to 29, Absent under 10. A missing record is Pending, never Absent (Z03).

export type TermSession = { id: number; number: number | null; title: string | null; date: string; time: string | null; kind: "upcoming" | "held" | "pending" };

const visible: Prisma.OsfEpisodesWhereInput = { is_test: false, OR: [{ is_active: true }, { is_active: null }] };
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

/** Every session from the chapter's start date, newest first. Held = the Zoom report is in; Report pending = it has not arrived yet. */
export async function termSessions(chapter: { startsOn: Date }, now = Date.now()): Promise<TermSession[]> {
  const eps = await db.osfEpisodes.findMany({
    where: { AND: [visible, { archived_at: null, event_date: { gte: chapter.startsOn } }] },
    include: { attendance_syncs: true },
    orderBy: [{ event_date: "desc" }, { id: "desc" }],
  });
  return eps.map((e) => {
    const end = eventEnd({ event_date: day(e.event_date), event_time: e.event_time });
    const upcoming = end !== null && now < end;
    return { id: e.id, number: e.episode_number, title: e.title, date: day(e.event_date), time: e.event_time, kind: upcoming ? "upcoming" : e.attendance_syncs?.report_complete === true ? "held" : "pending" };
  });
}

export const sessionLabel = (s: Pick<TermSession, "number" | "title">) => `EP ${s.number ?? ""}${s.title ? ` · ${s.title}` : ""}`.replace("EP  ·", "·").trim();

export type CellStatus = AttendanceStatus; // "not_synced" is shown as Pending

/** For each member, the status and seconds in each past session. A student with no registration is Absent only once the report is in; otherwise Pending. */
export async function attendanceFor(members: { id: string; email: string }[], sessions: TermSession[]) {
  const past = sessions.filter((s) => s.kind !== "upcoming");
  const out = new Map<string, Map<number, { status: CellStatus; seconds: number }>>();
  for (const m of members) out.set(m.id, new Map());
  if (!members.length || !past.length) return out;
  const contacts = await db.osfStudents.findMany({ where: { OR: members.map((m) => ({ email: { equals: m.email.trim(), mode: "insensitive" as const } })) } });
  const contactOf = new Map(contacts.map((c) => [c.email?.trim().toLowerCase() ?? "", c.id]));
  const regs = contacts.length
    ? await db.osfEpisodeRegistrations.findMany({
        where: { student_id: { in: contacts.map((c) => c.id) }, episode_id: { in: past.map((s) => s.id) }, episodes: { is_test: false } },
        include: { episodes: { include: { attendance_syncs: true } }, attendance_overrides: true, zoom_registration_jobs: true, attendance_participants: { where: { duplicate_of: null } } },
      })
    : [];
  const regOf = new Map(regs.map((r) => [`${r.student_id}:${r.episode_id}`, r]));
  for (const m of members) {
    const cid = contactOf.get(m.email.trim().toLowerCase());
    for (const s of past) {
      const r = cid != null ? regOf.get(`${cid}:${s.id}`) : undefined;
      if (r) {
        const a = attendanceOf(r);
        out.get(m.id)!.set(s.id, { status: a.status, seconds: a.seconds });
      } else out.get(m.id)!.set(s.id, { status: s.kind === "held" ? "absent" : "not_synced", seconds: 0 });
    }
  }
  return out;
}
