"use client";
import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { DialogCard } from "@/components/admin/dialog-card";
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
function Tap({ label, busy, run, ghost, danger, link }: { label: string; busy: string; run: () => Promise<PitchState>; ghost?: boolean; danger?: boolean; link?: boolean }) {
  const [state, setState] = useState<PitchState>({});
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" className={`one-btn${link ? " one-btn-link pt-btn" : ghost ? " one-btn-ghost" : ""}`} data-danger={danger ? "true" : undefined} disabled={pending} onClick={() => start(async () => setState(await run()))}>{pending ? busy : label}</button>
      {state.error && <span role="alert" className="one-error">{state.error}</span>}
      {state.ok && <span role="status" className="one-help">{state.ok}</span>}
    </>
  );
}
/** Board 30b: asks first, then queues the branded thank-you email. */
export function SendThankYou({ id, email, disabled }: { id: number; email: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<PitchState>({});
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" className="one-btn one-btn-ghost pt-btn" disabled={disabled} onClick={() => { setState({}); setOpen(true); }}>Speaker thank-you email</button>
      <DialogCard open={open} onOpenChange={setOpen} title="Send the speaker thank-you email?" sub={`Please confirm you would like to send the branded acknowledgement to ${email}. The email status can be refreshed afterwards.`} className="pt-dlg">
        {state.error && <div role="alert" className="one-error">{state.error}</div>}
        <div className="dc-btns pt-dlg-btns">
          <button type="button" className="one-btn" disabled={pending} onClick={() => start(async () => { const r = await queueThankYouAction(id); setState(r); if (!r.error) setOpen(false); })}>{pending ? "Sending…" : "Send email"}</button>
          <button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
        </div>
      </DialogCard>
      {state.ok && <span role="status" className="one-help">{state.ok}</span>}
    </>
  );
}
export const RefreshStatus = ({ href }: { href: string }) => <Link className="one-btn one-btn-ghost pt-btn" href={href} prefetch={false}>Refresh email status</Link>;
export const TrashButton = ({ id, link }: { id: number; link?: boolean }) => <Tap label="Move to trash" busy="Moving…" ghost={!link} link={link} run={() => trashAction(id)} />;
export const RestoreButton = ({ id }: { id: number }) => <Tap label="Restore" busy="Restoring…" ghost run={() => restoreAction(id)} />;

/** Typed confirmation (board 30b): a card that asks for the words, and the server checks them again. */
function TypedDialog({ trigger, triggerClass, title, sub, phrase, confirmLabel, action }: { trigger: string; triggerClass: string; title: string; sub: string; phrase: string; confirmLabel: string; action: (p: PitchState, fd: FormData) => Promise<PitchState>; }) {
  const [open, setOpen] = useState(false);
  const [state, run, pending] = useActionState<PitchState, FormData>(action, {});
  return (
    <>
      <button type="button" className={triggerClass} onClick={() => setOpen(true)}>{trigger}</button>
      <DialogCard open={open} onOpenChange={setOpen} title={title} sub={sub} className="pt-dlg">
        <form action={run} noValidate>
          <div className="pt-confirm">
            <label htmlFor={`pt-confirm-${phrase.length}`}>Confirmation<span className="one-req"> *</span></label>
            <input id={`pt-confirm-${phrase.length}`} name="confirmation" className="one-input" autoComplete="off" required placeholder={phrase} aria-invalid={!!state.error} />
            {state.error && <div role="alert" className="one-error">{state.error}</div>}
            {state.ok && <div role="status" className="one-help">{state.ok}</div>}
          </div>
          <div className="dc-btns pt-dlg-btns"><button className="one-btn" type="submit" disabled={pending}>{pending ? "Working…" : confirmLabel}</button><button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen(false)}>Cancel</button></div>
        </form>
      </DialogCard>
    </>
  );
}
export const DeleteForever = ({ id }: { id: number }) => (
  <TypedDialog trigger="Delete permanently" triggerClass="one-btn one-btn-link pt-btn" title="Delete permanently?" sub="Type DELETE PERMANENTLY to confirm. This cannot be undone." phrase="DELETE PERMANENTLY" confirmLabel="Delete permanently" action={deleteForeverAction.bind(null, id)} />
);
export const EmptyTrash = ({ ids }: { ids: number[] }) => (
  <TypedDialog trigger="Empty trash" triggerClass="one-btn one-btn-ghost pt-btn" title="Empty trash?" sub={`Type EMPTY TRASH to permanently delete the ${ids.length} enquiries listed here and their contact details. This cannot be undone.`} phrase="EMPTY TRASH" confirmLabel="Empty trash" action={emptyTrashAction.bind(null, ids)} />
);
