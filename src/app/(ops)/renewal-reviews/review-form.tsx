"use client";
import { useActionState } from "react";
import { decideClaimAction, type ReviewState } from "./actions";

/** Board 100: the reason box and the two buttons under the ID card. */
export function ReviewForm({ id, price }: { id: string; price: number }) {
  const [state, run, pending] = useActionState<ReviewState, FormData>(decideClaimAction.bind(null, id), {});
  return (
    <form action={run} noValidate>
      <div className="rv-reason">
        <label htmlFor="rv-reason" className="one-label">Reason if not approved</label>
        <textarea id="rv-reason" name="reason" className="one-input rv-textarea" rows={3} maxLength={500} placeholder="Required when not approved" aria-invalid={!!state.error} />
        <div className="rv-hint">The student sees this reason.</div>
      </div>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      <div className="rv-btns">
        <button className="one-btn one-btn-ghost rv-btn" type="submit" name="decision" value="NOT_APPROVE" disabled={pending}>Not approved</button>
        <button className="one-btn rv-btn" type="submit" name="decision" value="APPROVE" disabled={pending}>Approve</button>
      </div>
      <div className="rv-note">Approving lets the student pay Rs {price}. Both actions are logged and the student is emailed. The ID card is kept until the membership expires.</div>
    </form>
  );
}
