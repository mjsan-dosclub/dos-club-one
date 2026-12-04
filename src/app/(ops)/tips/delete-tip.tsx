"use client";
import Link from "next/link";
import { useActionState } from "react";
import { deleteTipAction, type TipState } from "./actions";

/** Board 35: the plain confirmation under the table (no typed word, DC-185). */
export function DeleteTip({ id }: { id: number }) {
  const [state, run, pending] = useActionState<TipState, FormData>(deleteTipAction.bind(null, id), {});
  return (
    <form action={run} noValidate className="tp-confirm">
      <b>Delete this tip?</b><br />This permanently removes the tip from the website and app.
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      <div className="tp-btns">
        <button className="one-btn tp-btn" type="submit" disabled={pending} data-danger="true">{pending ? "Deleting…" : "Delete tip"}</button>
        <Link className="one-btn one-btn-ghost tp-btn" href={`/tips?pick=${id}`}>Cancel</Link>
      </div>
    </form>
  );
}
