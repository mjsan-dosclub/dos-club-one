import "server-only";
import { eventStart } from "@/lib/events/time";
import { joinOpensAt } from "@/lib/student-sessions";
import { listMemberCertificates } from "@/server/certificates";
import { isOwnMember } from "@/server/billing-view";
import { homeData } from "@/server/student-sessions";

const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());

/** Everything the app's Home (board M08) shows, from the same functions as the web Home. Times are ISO instants; the app shows them in India time (DC-156). */
export async function mobileHome(memberId: string, now = Date.now()) {
  const [h, certs, hasBilling] = await Promise.all([homeData(memberId, now), listMemberCertificates(memberId), isOwnMember(memberId)]);
  const n = h.next;
  return {
    name: h.name,
    hasBilling, // a member whose college pays has no Billing (board M29)
    chapter: { name: h.chapter.name, validUntil: h.chapter.validUntil, week: Math.max(0, Math.min(52, h.chapter.week)), graceDaysLeft: h.grace?.daysLeft ?? null },
    next: n
      ? {
          id: n.row.id,
          episode: n.row.episode_number,
          title: n.row.title,
          startsAt: iso(eventStart({ event_date: n.detail.event_date, event_time: n.detail.event_time })),
          mode: n.detail.event_mode,
          registered: n.detail.registered,
          canRegister: n.detail.can_register,
          join: { state: n.detail.join.state, url: n.detail.join.url, opensAt: iso(joinOpensAt({ event_date: n.detail.event_date, event_time: n.detail.event_time })) },
        }
      : null,
    certificates: { ready: certs.filter((c) => c.status === "ISSUED").length },
    recent: h.recent.map((r) => ({ id: r.id, episode: r.episode_number, date: r.event_date, status: r.status, minutes: Math.round(r.minutes) })),
  };
}
