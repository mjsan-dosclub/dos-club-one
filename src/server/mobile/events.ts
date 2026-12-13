import "server-only";
import { safeHref } from "@/lib/student-sessions";
import { getSession, listSessions, registerForSession } from "@/server/student-sessions";

/** Board M09 (Events): the same rows as the web Events page. The app words the status and certificate columns itself, as the web does. */
export async function mobileEvents(memberId: string, now = Date.now()) {
  const rows = await listSessions(memberId, now);
  return rows.map((r) => ({
    id: r.id,
    episode: r.episode_number,
    title: r.title,
    date: r.event_date,
    upcoming: r.upcoming,
    registered: r.registered,
    canRegister: r.can_register,
    status: r.status,
    minutes: r.minutes,
    certificate: r.certificate,
  }));
}

type Material = { title?: unknown; url?: unknown };

/** Board M10 (Event detail): same rules as the web page. The lounge is only for a student who was in the call; links must be http(s). */
export async function mobileEventDetail(memberId: string, episodeId: number, now = Date.now()) {
  const d = await getSession(memberId, episodeId, now);
  if (!d) return null;
  const materials = (Array.isArray(d.lounge?.materials) ? (d.lounge!.materials as Material[]) : [])
    .filter((m) => typeof m.title === "string" && safeHref(m.url))
    .map((m) => ({ title: String(m.title), url: safeHref(m.url)! }));
  return {
    id: d.id,
    episode: d.episode_number,
    title: d.title,
    date: d.event_date,
    time: d.event_time,
    mode: d.event_mode,
    recap: d.recap,
    upcoming: d.upcoming,
    registered: d.registered,
    canRegister: d.can_register,
    join: { state: d.join.state, url: d.join.url, opensAt: d.join.opens_at === null ? null : new Date(d.join.opens_at).toISOString() },
    attendance: d.attendance,
    lounge: d.lounge ? { notes: d.lounge.notes, recordingUrl: safeHref(d.lounge.recording_url), materials } : null,
    speaker: { name: d.speaker.name, designation: d.speaker.designation },
  };
}

export const registerMobile = registerForSession;
