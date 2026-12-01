import { formatDay } from "@/lib/format-time";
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
          <p>Your seat is reserved. Sessions open to you on that date.</p>
          <div className="one-actions"><a className="one-btn one-btn-ghost" href="/sign-in">Back to sign in</a></div>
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
