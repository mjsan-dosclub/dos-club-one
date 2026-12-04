import "server-only";
import { db } from "@/lib/db";
import { chapterWeek } from "@/lib/student-sessions";
import type { SessionAdmin } from "./auth/session";
import { lines, type SessionLine } from "./college-sessions";
import { used } from "./seats";

// The College Overview (board 19, DC-150): chapter-only numbers, from the signed-in admin's own chapter.

export const AVG_SESSIONS = 4; // "Last 4 sessions" on the board

export type Overview = {
  chapterName: string; endsOn: string; week: number;
  seats: { used: number; total: number; free: number };
  invitesPending: number;
  attendance: { percent: number | null; sessions: number };
  flagged: number;
  lastSessions: SessionLine[];
};

/**
 * Average attendance: for each of the last 4 held sessions (Zoom report in), the share of the chapter's active students who were Present;
 * the average of those shares, rounded.
 * TODO(QUESTION) OQ-104: the owner has not defined "Avg. attendance"; this is the reading that matches "Last 4 sessions" and the Present rule.
 */
export const averagePresent = (held: SessionLine[], students: number): { percent: number | null; sessions: number } => {
  const last = held.slice(0, AVG_SESSIONS);
  if (!last.length || !students) return { percent: null, sessions: last.length };
  const shares = last.map((r) => (r.counts!.present / students) * 100);
  return { percent: Math.round(shares.reduce((a, b) => a + b, 0) / shares.length), sessions: last.length };
};

export async function collegeOverview(actor: SessionAdmin, now = Date.now()): Promise<Overview> {
  const { ch, rows, students } = await lines(actor, now);
  const invites = await db.member.count({ where: { chapterId: ch.id, status: "INVITED" } });
  const taken = await used(db, ch.id);
  const past = rows.filter((r) => r.kind !== "upcoming");
  return {
    chapterName: ch.name, endsOn: ch.endsOn.toISOString().slice(0, 10), week: chapterWeek(ch.startsOn.toISOString().slice(0, 10), now),
    seats: { used: taken, total: ch.seats ?? 0, free: Math.max(0, (ch.seats ?? 0) - taken) },
    invitesPending: invites,
    attendance: averagePresent(rows.filter((r) => r.kind === "held"), students.length),
    flagged: 0, // TODO(QUESTION) OQ-99: no account-sharing data yet (see college-students.ts)
    lastSessions: past.slice(0, 3),
  };
}

