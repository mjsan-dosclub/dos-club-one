import { dayLabel, JOIN_OPENS_MINUTES_BEFORE, joinOpensAt } from "@/lib/student-sessions";
import { clock12, splitRange } from "@/lib/events/time";
import type { SessionDetail, SessionRow } from "@/server/student-sessions";
import { registerAction } from "./sessions/actions";

export const epLabel = (n: number | null, title: string | null) => `EP ${n ?? "–"} · ${title ?? "Untitled"}`;

export function startLabel(eventTime: string | null): string {
  const r = splitRange(eventTime);
  return r ? `${clock12(r.start) ?? r.start} IST` : "";
}

export function statusLabel(r: Pick<SessionRow, "status" | "minutes">): string {
  switch (r.status) {
    case "registered": return "Registered";
    case "present": return `Present · ${Math.round(r.minutes)} min`;
    case "partial": return `Partial · ${Math.round(r.minutes)} min`;
    case "absent": return "Absent";
    default: return "Pending";
  }
}

export function RegisterButton({ episode, back }: { episode: number; back?: "home" }) {
  return (
    <form action={registerAction}>
      <input type="hidden" name="episode" value={episode} />
      {back && <input type="hidden" name="back" value={back} />}
      <button className="one-btn" type="submit">Register</button>
    </form>
  );
}

/** Join card (canvas 08): the button opens 15 minutes before the start and goes to the student's own Zoom link. */
export function JoinBlock({ d }: { d: Pick<SessionDetail, "registered" | "join" | "id" | "can_register" | "event_date" | "event_time"> }) {
  if (d.join.state === "over") return null;
  if (!d.registered) return d.can_register ? <RegisterButton episode={d.id} /> : <p className="one-muted">Registration for this session is closed.</p>;
  const opens = joinOpensAt({ event_date: d.event_date, event_time: d.event_time });
  const clock = opens ? new Date(opens).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "";
  return (
    <div className="m-join">
      <span className="one-badge one-badge-ok">Registered</span>
      {d.join.state === "open" && d.join.url ? (
        <a className="one-btn" href={d.join.url} target="_blank" rel="noopener noreferrer">Join session</a>
      ) : (
        <button className="one-btn" type="button" disabled>Join session</button>
      )}
      <span className="one-muted">
        {d.join.state === "before" ? `Join opens ${clock}` : d.join.url ? "Opens in Zoom" : "Your Zoom link is being prepared. Please check again in a few minutes."}
        {d.join.state === "before" ? ` (${JOIN_OPENS_MINUTES_BEFORE} minutes before)` : ""}
      </span>
    </div>
  );
}

export { dayLabel };
