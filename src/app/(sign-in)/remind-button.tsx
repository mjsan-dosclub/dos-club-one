"use client";
import { useActionState } from "react";
import { remindMe, type ReminderState } from "./sign-in/actions";

/** "Remind me by email" (canvas 06): one click saves the request; the button is replaced by a confirmation. */
export function RemindButton() {
  const [state, act, busy] = useActionState<ReminderState>(remindMe, {});
  if (state.done) return <p className="one-badge one-badge-ok" role="status">We will email you on the start date</p>;
  return (
    <form action={act}>
      <button type="submit" className="one-btn" disabled={busy}>{busy ? "Saving…" : "Remind me by email"}</button>
      {state.error && <p className="one-error" role="alert">{state.error}</p>}
    </form>
  );
}
