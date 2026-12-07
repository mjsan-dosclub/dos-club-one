import Link from "next/link";
import type { getStudentActivityByEmail } from "@/server/student-activity";

type Activity = NonNullable<Awaited<ReturnType<typeof getStudentActivityByEmail>>>;

const LABEL: Record<string, [string, string]> = {
  present: ["Present", "one-badge-ok"], partial: ["Partial", "one-badge-info"], absent: ["Absent", "one-badge-danger"], not_synced: ["Attendance not available", "one-badge-muted"],
};
const day = (iso: string) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "");

/** Board 32 on the student page: the sessions this member registered for and how long they stayed, from Zoom. Members only: found by the member's sign-in email. */
export function EventActivity({ activity }: { activity: Activity | null }) {
  return (
    <section className="stp-card" aria-labelledby="stp-ev-t">
      <div className="stp-card-t" id="stp-ev-t">Event activity</div>
      {!activity || activity.events.length === 0 ? (
        <div className="stp-ev-note">Not registered for any session yet.</div>
      ) : (
        <>
          <div className="stp-ev-stats">
            {([["Registrations", activity.summary.registrations], ["Events attended", activity.summary.attended], ["Present", activity.summary.present], ["Partial", activity.summary.partial], ["Absent", activity.summary.absent], ["Minutes on Zoom", activity.summary.zoom_minutes]] as const).map(([k, v]) => (
              <div key={k}><div className="stp-k">{k}</div><b className="stp-ev-num">{v}</b></div>
            ))}
          </div>
          <div className="stp-ev-note">Newest event first. Current college and year are shown above; these are not historical academic snapshots.</div>
          {activity.events.map((e) => {
            const [label, tone] = LABEL[e.attendance_status] ?? ["", "one-badge-muted"];
            return (
              <div className="stp-row stp-ev-row" key={e.registration_id}>
                <span className="stp-k">Episode {e.episode_number}</span>
                <span className="stp-v">
                  <b>{e.title}</b>
                  <span className="stp-ev-sub">Registered {day(e.registered_at?.slice(0, 10) ?? "")} · {e.duration_estimated ? "≈ " : ""}{e.minutes} minutes</span>
                  <span className={`one-badge ${tone}`}>{label}</span>
                  {e.manually_adjusted && <span className="stp-ev-sub">Admin adjusted</span>}
                  <Link className="sl-link" href={`/events/${e.episode_id}/attendance`}>Mark present / absent</Link>
                </span>
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
