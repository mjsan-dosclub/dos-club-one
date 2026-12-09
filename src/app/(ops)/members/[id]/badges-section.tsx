"use client";
import { useState, useTransition } from "react";
import { giveBadgeAction, removeBadgeAction } from "./badge-actions";

type Row = { key: string; name: string; held: boolean; since: string | null; how: string; entries: string[] };

// One card, three hand-given badges. Give or Remove opens a reason box in the page (no browser dialogs); the reason is audited.
export function BadgesSection({ memberId, rows, title = "Badges", sub = "Given by a Super Admin. Every change needs a reason and is kept in the audit log." }: { memberId: string; rows: Row[]; title?: string; sub?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const held = new Set(rows.filter((r) => r.held).map((r) => r.key));
  const submit = (r: Row) => start(async () => {
    const res = await (r.held ? removeBadgeAction : giveBadgeAction)(memberId, r.key, reason);
    if (res.ok) { setOpen(null); setReason(""); setError(null); } else setError(res.error);
  });
  return (
    <section className="one-card ops-badges" aria-labelledby="badges-h">
      <h2 id="badges-h" className="ops-badges-h">{title}</h2>
      <p className="ops-badges-sub">{sub}</p>
      {rows.map((r) => {
        const blocked = r.key === "lead-ambassador" && !r.held && !held.has("chapter-ambassador") ? "Give Chapter Ambassador first"
          : r.key === "chapter-ambassador" && r.held && held.has("lead-ambassador") ? "Remove Lead Ambassador first" : null;
        return (
          <div key={r.key} className="ops-badge-row">
            <div><strong>{r.name}</strong><div className="ops-badges-sub">{r.held ? `Given on ${r.since!.slice(0, 10)}` : r.how}</div>{r.key === "hackathon-participant" && <div className="ops-badges-sub">{r.entries.length ? `Student added: ${r.entries.join(", ")}` : "The student has not added a hackathon yet"}</div>}</div>
            {blocked ? <span className="ops-badges-sub">{blocked}</span> : <button type="button" className="one-btn one-btn-ghost" onClick={() => { setOpen(open === r.key ? null : r.key); setReason(""); setError(null); }}>{r.held ? "Remove" : "Give"}</button>}
            {open === r.key && (
              <div className="ops-badge-form">
                <label htmlFor={`why-${r.key}`}>Reason <span aria-hidden="true">*</span></label>
                <input id={`why-${r.key}`} className="one-input" required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Leads the Sample College chapter" aria-invalid={!!error} aria-describedby={error ? `why-${r.key}-e` : undefined} />
                {error && <div id={`why-${r.key}-e`} role="alert" className="ops-badges-err">{error}</div>}
                <div className="ops-badge-btns">
                  <button type="button" className="one-btn one-btn-primary" disabled={pending} onClick={() => submit(r)}>{pending ? "Saving…" : r.held ? "Remove badge" : "Give badge"}</button>
                  <button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen(null)}>Cancel</button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
