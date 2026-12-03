import { formatDay } from "@/lib/format-time";
import { RemindButton } from "./remind-button";
import { OSF_URL, supportMail } from "./ui";

const fmt = (iso?: string) => (iso ? `${formatDay(new Date(`${iso}T00:00:00Z`))} ${new Date(`${iso}T00:00:00Z`).getUTCFullYear()}` : "");

/** Canvas 06 cards for a student whose chapter has not started, has ended or is suspended. The suspended wording is plain until the owner supplies copy. */
export function ChapterBlockCard({ reason, chapter, on }: { reason: "not_started" | "expired" | "suspended"; chapter?: string; on?: string }) {
  return (
    <div className="one-card one-card-narrow">
      {reason === "not_started" && (
        <>
          <span className="one-badge one-badge-warn">Chapter not active</span>
          <h3>{chapter ? `${chapter} chapter starts on ${fmt(on)}` : `Your chapter starts on ${fmt(on)}`}</h3>
          <p>Your seat is reserved. Sessions open to you on that date. We will email you when it starts.</p>
          <div className="one-actions"><RemindButton /><a className="one-btn one-btn-ghost" href="/sign-in">Back to sign in</a></div>
        </>
      )}
      {reason === "expired" && (
        <>
          <span className="one-badge one-badge-danger">Chapter expired</span>
          <h3>Your college chapter has ended</h3>
          <p>Your passport and certificates are safe and downloadable. New sessions need a new membership.</p>
          <div className="one-actions"><a className="one-btn" href={OSF_URL}>Join on OSF</a></div>
        </>
      )}
      {reason === "suspended" && (
        <>
          <span className="one-badge one-badge-danger">Chapter suspended</span>
          <h3>Your college chapter is suspended</h3>
          <p>Please contact your college admin or DOS Club support.</p>
          <div className="one-actions"><a className="one-btn" href={supportMail}>Contact support</a></div>
        </>
      )}
    </div>
  );
}

/** Canvas 06 "Grace period": the chapter ended, the student can keep attending for a few more days. Shown on Home. */
export function GraceCard({ chapter, endedOn, daysLeft, until, adminEmail }: { chapter: string; endedOn: string; daysLeft: number; until: string; adminEmail?: string | null }) {
  return (
    <section className="one-card" aria-labelledby="grace-h">
      <span className="one-badge one-badge-warn">Grace period</span>
      <h3 id="grace-h">{chapter} chapter ended on {fmt(endedOn)}. {daysLeft} day{daysLeft === 1 ? "" : "s"} of access left</h3>
      <p>Your college has not renewed. You can keep attending until {fmt(until)}. Ask your admin to renew, or continue as an individual.</p>
      <div className="one-actions">
        <a className="one-btn" href={OSF_URL}>Join on OSF</a>
        <a className="one-btn one-btn-ghost" href={adminEmail ? `mailto:${adminEmail}` : supportMail}>Check with admin</a>
      </div>
    </section>
  );
}
