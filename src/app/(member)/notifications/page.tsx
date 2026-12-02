import Link from "next/link";
import { requireMember } from "@/server/member-auth";
import { listAllNudges } from "@/server/nudges";
import { clearAllNudgesAction, dismissNudgeAction } from "../home/nudge-actions";

export const metadata = { title: { absolute: "Notifications · DOS Club One" } };

const ago = (iso: string) => {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (mins < 60) return `${Math.max(mins, 1)}m`;
  if (mins < 1440) return `${Math.round(mins / 60)}h`;
  return `${Math.round(mins / 1440)}d`;
};

// Notifications page (canvas 13): everything that needs the student's attention, with dismiss and clear all.
export default async function NotificationsPage() {
  const me = await requireMember();
  const { open, cleared } = await listAllNudges(me.memberId);
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
        <div>
          <h1>Notifications</h1>
          <p className="one-muted" style={{ marginTop: 6 }}>Everything that needs your attention.</p>
        </div>
        {open.length > 0 && (
          <form action={clearAllNudgesAction}>
            <button type="submit" className="one-btn one-btn-ghost">Clear all</button>
          </form>
        )}
      </div>
      <div className="one-card m-notes" style={{ padding: 0, marginTop: 18 }}>
        {open.length === 0 ? (
          <p className="m-note-empty">You are all caught up. New roles, skills and session notes appear here.</p>
        ) : (
          <ul>
            {open.map((n) => (
              <li key={n.id}>
                <span className="m-dot" aria-hidden="true" />
                <div>
                  <strong>{n.title}</strong>
                  <div className="one-muted">{n.body} <Link className="one-link" href={n.href}>Open</Link></div>
                </div>
                <span className="one-mono one-muted">{ago(n.createdAt)}</span>
                <form action={dismissNudgeAction}>
                  <input type="hidden" name="id" value={n.id} />
                  <button type="submit" className="one-btn one-btn-ghost" aria-label={`Dismiss: ${n.title}`}>Dismiss</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>
      {cleared.length > 0 && (
        <>
          <p className="one-eyebrow" style={{ margin: "26px 0 8px" }}>Cleared</p>
          <div className="one-card m-notes m-notes-old" style={{ padding: 0 }}>
            <ul>
              {cleared.map((n) => (
                <li key={n.id}>
                  <span className="m-dot m-dot-off" aria-hidden="true" />
                  <div><strong>{n.title}</strong><div className="one-muted">{n.body}</div></div>
                  <span className="one-mono one-muted">{ago(n.createdAt)}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </>
  );
}
