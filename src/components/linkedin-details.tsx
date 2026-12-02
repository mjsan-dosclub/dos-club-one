"use client";
import { useState } from "react";

/** "Add to LinkedIn" without a prefilled link (LinkedIn retired it): the values to copy, and LinkedIn's own help page that shows where to paste them. */
export function LinkedInDetails({ rows, helpUrl }: { rows: { label: string; value: string }[]; helpUrl: string }) {
  const [copied, setCopied] = useState("");
  const [failed, setFailed] = useState(false);
  async function copy(label: string, value: string) {
    try { await navigator.clipboard.writeText(value); setCopied(label); setFailed(false); } catch { setFailed(true); }
  }
  return (
    <details className="m-gap">
      <summary>Add to LinkedIn</summary>
      <dl style={{ margin: "12px 0", display: "grid", gridTemplateColumns: "auto 1fr auto", gap: "8px 12px", alignItems: "center" }}>
        {rows.map((r) => (
          <div key={r.label} style={{ display: "contents" }}>
            <dt className="one-muted">{r.label}</dt>
            <dd style={{ margin: 0, overflowWrap: "anywhere" }}>{r.value}</dd>
            <dd style={{ margin: 0 }}><button type="button" className="one-btn one-btn-ghost" onClick={() => copy(r.label, r.value)} aria-label={`Copy ${r.label}`}>{copied === r.label ? "Copied" : "Copy"}</button></dd>
          </div>
        ))}
      </dl>
      {failed && <p role="alert" className="one-error">Your browser did not allow copying. Select the text and copy it by hand.</p>}
      <p className="one-help">Open your LinkedIn profile, choose Add profile section, then Licenses &amp; certifications, and paste these values. <a href={helpUrl} target="_blank" rel="noopener noreferrer">LinkedIn’s steps ↗</a></p>
    </details>
  );
}
