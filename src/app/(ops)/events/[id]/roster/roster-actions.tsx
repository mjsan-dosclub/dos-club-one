"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DialogCard } from "@/components/admin/dialog-card";
import { removeRegistrationAction, retryZoomAction, type SimpleState } from "../../actions";

/** The last cell of a roster row (board 26): the main Zoom button for the row and the ⋯ menu (profile, Stop WhatsApp, Remove). The confirmation is the dialog of board 26b. */
export function RosterActions({ episodeId, registrationId, studentId, name, zoomButton, canRemove }: { episodeId: number; registrationId: number; studentId: number; name: string; zoomButton: "Register" | "Retry" | null; canRemove: boolean }) {
  const router = useRouter();
  const [ask, setAsk] = useState<null | "remove">(null);
  const [state, setState] = useState<SimpleState>({});
  const [pending, start] = useTransition();
  const go = (fn: () => Promise<SimpleState>) => start(async () => { setState(await fn()); setAsk(null); router.refresh(); });
  return (
    <div className="rs-act">
      {zoomButton && <button className="one-btn one-btn-ghost" type="button" disabled={pending} onClick={() => go(() => retryZoomAction(episodeId, registrationId))}>{zoomButton}</button>}{" "}
      <details className="pe-more">
        <summary aria-label={`More actions for ${name}`}>⋯</summary>
        <div className="pe-menu" role="menu">
          <Link role="menuitem" href={`/contacts/${studentId}`}>Open profile</Link>
          {canRemove && <button role="menuitem" type="button" className="pe-danger" onClick={() => setAsk("remove")}>Remove registration</button>}
        </div>
      </details>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      <DialogCard open={ask === "remove"} onOpenChange={(o) => !o && setAsk(null)} title="Remove attendee registration?" sub={`Please confirm that ${name} should be removed from this event. Their event registration and Zoom access will remain available. Please also remove their number from any exported list. This does not cancel their registration or recall an invitation in Zoom.`}>
        <div className="dc-btns">
          <button className="one-btn" type="button" disabled={pending} onClick={() => go(() => removeRegistrationAction(episodeId, studentId))}>Remove registration</button>
          <button className="one-btn one-btn-ghost" type="button" onClick={() => setAsk(null)}>Keep</button>
        </div>
      </DialogCard>
    </div>
  );
}
