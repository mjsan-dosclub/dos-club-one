"use client";
import Link from "next/link";
import { useActionState } from "react";
import { updateCommonChapterAction, type EditState } from "../actions";

export function EditCommonChapterForm({ defaultEmail }: { defaultEmail: string }) {
  const [state, action, pending] = useActionState<EditState, FormData>(updateCommonChapterAction, {});
  const e = state.errors ?? {};
  const v = state.values?.extraEmail ?? defaultEmail;
  return (
    <form action={action} className="one-card" style={{ maxWidth: 760, padding: 28 }} noValidate>
      {e.form && <div role="alert" className="one-error" style={{ marginBottom: 12 }}>{e.form}</div>}
      <div className="one-field">
        <label htmlFor="extraEmail">Additional email for communication<span className="one-muted" style={{ fontWeight: 400 }}> optional</span></label>
        <input id="extraEmail" name="extraEmail" type="email" className="one-input" defaultValue={v} aria-invalid={!!e.extraEmail} />
        {e.extraEmail && <div className="one-error">{e.extraEmail}</div>}
      </div>
      <div className="one-actions">
        <button className="one-btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>
        <Link className="one-btn one-btn-ghost" href="/chapters/common">Cancel</Link>
      </div>
    </form>
  );
}
