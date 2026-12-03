"use client";
import { useActionState } from "react";
import { BULK_COLUMNS_TEXT } from "./bulk-columns";
import { bulkUploadAction, type BulkState } from "./actions";

export function BulkForm() {
  const [state, run, pending] = useActionState<BulkState, FormData>(bulkUploadAction, {});
  const r = state.result;
  return (
    <form action={run} className="one-card" style={{ maxWidth: 760 }} aria-labelledby="bulk-h">
      <h2 id="bulk-h" style={{ marginTop: 0 }}>Bulk upload</h2>
      <p className="one-help">One event per row in a CSV file (UTF-8, up to 500 rows). Rows go to the review queue; nothing is published until approved. An event whose official URL is already listed is skipped.</p>
      <p className="one-help"><b>Columns:</b> <span className="one-mono">{BULK_COLUMNS_TEXT}</span>. The first seven are required. Format: Online, In person or Hybrid. Dates: YYYY-MM-DD. Registration status: Open, Upcoming, Closed or Ended.</p>
      <div className="one-field">
        <label htmlFor="bulk-file">CSV file <span aria-hidden="true">*</span></label>
        <input id="bulk-file" name="file" type="file" accept=".csv,text/csv" className="one-input" required />
      </div>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      {r?.fileError && <div role="alert" className="one-error">{r.fileError}</div>}
      {r && !r.fileError && (
        <div role="status" className="flash"><span className="flash-icon" aria-hidden="true">✓</span><span>{r.created} added to the review queue, {r.skipped} skipped (already listed), {r.errors.length} with problems.</span></div>
      )}
      {r && r.errors.length > 0 && (
        <ul className="hk-errs">{r.errors.slice(0, 50).map((e) => <li key={e.row}>Row {e.row}: {e.message}</li>)}</ul>
      )}
      <div className="one-actions"><button className="one-btn" type="submit" disabled={pending}>{pending ? "Uploading…" : "Upload"}</button></div>
    </form>
  );
}
