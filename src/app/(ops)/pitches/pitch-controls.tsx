"use client";
import { useActionState, useState, useTransition } from "react";
import { PITCH_STATUSES, PITCH_STATUS_LABEL, type PitchStatus } from "@/lib/validation/pitch";
import { emptyTrashAction, deleteForeverAction, queueThankYouAction, restoreAction, statusAction, trashAction, type PitchState } from "./actions";

export function StatusForm({ id, status }: { id: number; status: PitchStatus }) {
  const [state, run, pending] = useActionState<PitchState, FormData>(statusAction.bind(null, id), {});
  return (
    <form action={run} noValidate style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
      <label htmlFor="pitch-status" className="one-label" style={{ margin: 0 }}>Status</label>
      <select id="pitch-status" name="status" className="one-input" defaultValue={status} style={{ width: 200 }}>
        {PITCH_STATUSES.map((s) => <option key={s} value={s}>{PITCH_STATUS_LABEL[s]}</option>)}
      </select>
      <button className="one-btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save status"}</button>
      {state.error && <span role="alert" className="one-error">{state.error}</span>}
      {state.ok && <span role="status" className="one-help">{state.ok}</span>}
    </form>
  );
}

/** One-tap buttons that call a server action and show its answer (no browser pop-ups). */
function Tap({ label, busy, run, ghost, danger }: { label: string; busy: string; run: () => Promise<PitchState>; ghost?: boolean; danger?: boolean }) {
  const [state, setState] = useState<PitchState>({});
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" className={`one-btn${ghost ? " one-btn-ghost" : ""}`} data-danger={danger ? "true" : undefined} disabled={pending} onClick={() => start(async () => setState(await run()))}>{pending ? busy : label}</button>
      {state.error && <span role="alert" className="one-error">{state.error}</span>}
      {state.ok && <span role="status" className="one-help">{state.ok}</span>}
    </>
  );
}
export const SendThankYou = ({ id, label }: { id: number; label: string }) => <Tap label={label} busy="Sending…" run={() => queueThankYouAction(id)} />;
export const TrashButton = ({ id }: { id: number }) => <Tap label="Move to trash" busy="Moving…" ghost run={() => trashAction(id)} />;
export const RestoreButton = ({ id }: { id: number }) => <Tap label="Restore" busy="Restoring…" ghost run={() => restoreAction(id)} />;

/** Typed confirmation, as everywhere in One: the words must be typed, and the server checks them again. */
function Typed({ action, phrase, label, intro, id }: { action: (p: PitchState, fd: FormData) => Promise<PitchState>; phrase: string; label: string; intro: string; id: string }) {
  const [state, run, pending] = useActionState<PitchState, FormData>(action, {});
  return (
    <form action={run} noValidate className="one-card" style={{ maxWidth: 760, marginTop: 16 }}>
      <p className="one-help" style={{ marginTop: 0 }}>{intro}</p>
      <div className="one-field">
        <label htmlFor={id}>Type <span className="one-mono">{phrase}</span> to confirm</label>
        <input id={id} name="confirmation" className="one-input" autoComplete="off" required aria-invalid={!!state.error} />
        {state.error && <div role="alert" className="one-error">{state.error}</div>}
        {state.ok && <div role="status" className="one-help">{state.ok}</div>}
      </div>
      <div className="one-actions"><button className="one-btn" type="submit" disabled={pending} data-danger="true">{pending ? "Working…" : label}</button></div>
    </form>
  );
}
export const DeleteForever = ({ id, title }: { id: number; title: string }) => (
  <Typed id="del-confirm" phrase="DELETE" label="Delete permanently" action={deleteForeverAction.bind(null, id)} intro={`This permanently deletes “${title}” and its contact details. It cannot be undone.`} />
);
export const EmptyTrash = ({ ids }: { ids: number[] }) => (
  <Typed id="empty-confirm" phrase="EMPTY TRASH" label="Empty trash" action={emptyTrashAction.bind(null, ids)} intro={`This permanently deletes the ${ids.length} enquiries listed here and their contact details. It cannot be undone. Enquiries trashed after you opened this page are kept.`} />
);
