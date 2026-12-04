"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DialogCard } from "@/components/admin/dialog-card";
import { removeRegistrationAction, retryZoomAction, withdrawAction, type SimpleState } from "../../actions";

/** The last cell of a roster row (board 26): the main Zoom button for the row and the ⋯ menu (profile, Stop WhatsApp, Remove). Both confirmations are the dialogs of board 26b. */
export function RosterActions({ episodeId, registrationId, studentId, name, zoomButton, canWithdraw, canRemove }: { episodeId: number; registrationId: number; studentId: number; name: string; zoomButton: "Register" | "Retry" | null; canWithdraw: boolean; canRemove: boolean }) {
  const router = useRouter();
  const [ask, setAsk] = useState<null | "withdraw" | "remove">(null);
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
          {canWithdraw && <button role="menuitem" type="button" onClick={() => setAsk("withdraw")}>Stop WhatsApp</button>}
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
      <DialogCard open={ask === "withdraw"} onOpenChange={(o) => !o && setAsk(null)} title="Stop WhatsApp event updates?" sub={`${name} will no longer receive updates for this event. Existing messages are not recalled.`}>
        <div className="dc-btns">
          <button className="one-btn" type="button" disabled={pending} onClick={() => go(() => withdrawAction(episodeId, registrationId))}>Stop updates</button>
          <button className="one-btn one-btn-ghost" type="button" onClick={() => setAsk(null)}>Keep</button>
        </div>
      </DialogCard>
    </div>
  );
}
