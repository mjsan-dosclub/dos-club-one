"use client";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { MAX_CSV_BYTES } from "@/lib/csv";
import { toCsv } from "@/lib/csv-export";
import { emailProblemText } from "@/lib/email-problem";
import type { ImportFileError, ImportPreview, ImportRow, ImportRun } from "@/server/college-import";
import { copyAllAction } from "../actions";
import { checkImportAction, runImportAction } from "./actions";

const STEP = 20;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const PILL: Record<ImportRow["status"], { cls: string; label: string }> = {
  ready: { cls: "one-badge one-badge-ok", label: "Ready" },
  fix: { cls: "one-badge one-badge-danger", label: "Needs fix" },
  registered: { cls: "one-badge one-badge-warn", label: "Already registered" },
  noseat: { cls: "one-badge one-badge-muted", label: "No free seat" },
};

function save(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
const template = () => save("students-template.csv", toCsv(["name", "email"], []));
const problems = (rows: ImportRow[]) => rows.filter((r) => r.status !== "ready");

export function ImportFlow({ chapterName, seats, used, free }: { chapterName: string; seats: number; used: number; free: number }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [run, setRun] = useState<ImportRun | null>(null);
  const [problem, setProblem] = useState<ImportFileError | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(STEP);
  const [note, setNote] = useState<string | null>(null);
  const [manual, setManual] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const step = run ? 3 : preview ? 2 : 1;

  const choose = () => input.current?.click();
  const reset = () => { setFile(null); setPreview(null); setRun(null); setProblem(null); setError(null); setShown(STEP); setNote(null); setManual(null); if (input.current) input.current.value = ""; };
  const form = (f: File) => { const d = new FormData(); d.set("file", f); return d; };

  function pick(f: File | undefined | null) {
    setError(null); setProblem(null);
    if (!f) return;
    // The same rules the server applies, answered at once so a wrong file never waits on the network.
    if (!/\.csv$/i.test(f.name)) return setProblem({ kind: "type", title: "Please choose a .csv file", hint: "Save your sheet as CSV (UTF-8) first." });
    if (f.size > MAX_CSV_BYTES) return setProblem({ kind: "large", title: `This file is over ${MAX_CSV_BYTES / 1024} KB`, hint: "Split it and upload in parts." });
    setFile(f);
    start(async () => {
      const r = await checkImportAction(form(f));
      if (!r.ok) return setError(r.error);
      if (r.preview.fileError) return setProblem(r.preview.fileError);
      setPreview(r.preview); setShown(STEP);
    });
  }
  function doImport() {
    if (!file) return;
    start(async () => {
      const r = await runImportAction(form(file));
      if (!r.ok) return setError(r.error);
      if (r.run.preview.fileError) { setPreview(null); return setProblem(r.run.preview.fileError); }
      setRun(r.run);
    });
  }
  async function copyPending() {
    const r = await copyAllAction();
    if (!r.ok || !r.text) return setNote(r.error ?? "No pending invites.");
    try { await navigator.clipboard.writeText(r.text); setNote(r.message ?? "Copied."); setManual(null); } catch { setManual(r.text); setNote("Copy the text below."); }
  }

  const dots = [1, 2, 3].map((n) => ({ n, label: ["Choose file", "Check rows", "Result"][n - 1]!, done: n < step || (n === 3 && step === 3), on: n <= step }));
  const sub = step === 1 ? "Add many students to your chapter at once from a CSV file." : step === 2 ? "Check the rows before anything is saved." : `Import result for ${run?.preview.fileName ?? ""}.`;
  const c = preview?.counts;

  return (
    <div className="cs-page">
      <div className="cs-head ci-head">
        <div>
          <h1>Import students</h1>
          <div className="one-sub">{sub}</div>
        </div>
        {step === 1 && <Link className="one-btn one-btn-ghost" href="/college/seats">Back to Seats and invites</Link>}
        {step === 2 && <button type="button" className="one-btn one-btn-ghost" onClick={reset} disabled={busy}>Choose another file</button>}
      </div>
      <div className="ci-chip"><span className="one-badge one-badge-muted">Your chapter: {chapterName}</span></div>

      <div className="one-card ci-steps" role="list" aria-label="Import steps">
        {dots.map((d, i) => (
          <div key={d.n} style={{ display: "contents" }}>
            {i > 0 && <div className="ci-line" aria-hidden="true" />}
            <div className="ci-step" role="listitem" aria-current={d.n === step ? "step" : undefined}>
              <span className={`ci-dot${d.on ? " ci-dot-on" : ""}`}>{d.n < step || (d.n === 3 && step === 3) ? "✓" : d.n}</span>
              <span className={`ci-step-l${d.on ? " ci-step-l-on" : ""}`}>{d.label}</span>
            </div>
          </div>
        ))}
      </div>

      <div aria-live="polite">
        {error && <div role="alert" className="one-notice one-notice-danger" style={{ marginBottom: 14 }}><div className="one-notice-icon" aria-hidden="true">!</div><div><b>{error}</b></div></div>}
        {busy && <div role="status" className="one-sub" style={{ marginBottom: 14 }}>{step === 1 ? "Checking your file…" : "Importing…"}</div>}
      </div>

      <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" aria-label="Students CSV file" tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />

      {step === 1 && (
        <>
          <div className="ci-seats"><div className="one-card">
            <div className="ci-nums">
              <div><div className="ci-n">{seats}</div><div className="one-sub">Seats</div></div>
              <div><div className="ci-n">{used}</div><div className="one-sub">Used</div></div>
              <div><div className="ci-n ci-n-free">{free}</div><div className="one-sub">Free</div></div>
            </div>
          </div></div>
          <div className="ci-grid">
            <div className="ci-col">
              <div className="ci-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (free > 0) pick(e.dataTransfer.files[0]); }}>
                <div className="ci-drop-t">Drop your students CSV here</div>
                <div className="one-sub">or choose it from your computer. .csv only, up to 200 KB, one student per row.</div>
                <div className="ci-drop-b">
                  <button type="button" className="one-btn" onClick={choose} disabled={busy || free === 0}>Choose file</button>
                  <button type="button" className="one-btn one-btn-ghost" onClick={template}>Download template</button>
                </div>
              </div>
              <div className="one-card">
                <div className="one-eyebrow">Columns</div>
                <div className="ci-cols-t"><b>Required:</b> <span className="one-mono">name, email</span></div>
                <div className="one-sub"><div className="ci-cols-s">One header row, then one student per row. The student completes the rest of the profile after first sign-in.</div></div>
              </div>
            </div>
            <div className="one-card">
              <div className="one-eyebrow">What happens next</div>
              {[
                "You see every row checked before anything is saved.",
                `You can add at most as many students as you have free seats (${free}).`,
                "Each new student gets the invite email.",
                "A student who is already in any chapter cannot be added to another.",
                "If the daily email limit is reached, the student is still added and you copy the invite link yourself.",
              ].map((t) => <div key={t} className="ci-rule"><span>✓</span><span>{t}</span></div>)}
            </div>
          </div>
          {(problem || free === 0) && (
            <div className="ci-errs">
              {problem ? (
                <div className="one-card ci-err" role="alert">
                  <div className="one-eyebrow">{{ type: "Wrong file type", large: "Too large", column: "Missing column", other: "Cannot read this file" }[problem.kind]}</div>
                  <div className="ci-err-t">{problem.title}</div>
                  <div className="one-sub">{problem.hint}</div>
                  <div className="ci-err-b">
                    {problem.kind === "column" ? <button type="button" className="one-btn one-btn-ghost" onClick={template}>Download template</button> : <button type="button" className="one-btn one-btn-ghost" onClick={choose} disabled={free === 0}>{problem.kind === "type" ? "Choose file" : "Choose another file"}</button>}
                  </div>
                </div>
              ) : (
                <div className="one-card ci-err" role="alert">
                  <div className="one-eyebrow">No free seats</div>
                  <div className="ci-err-t">All {seats} seats are used</div>
                  <div className="one-sub">Ask Super Admin for more seats before you add students.</div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {step === 2 && preview && c && (
        <>
          <div className="ci-counts">
            <div className="one-card"><div className="ci-n">{c.read}</div><div className="one-sub">Rows read from {preview.fileName}</div></div>
            <div className="one-card"><div className="ci-n ci-n-free">{c.ready}</div><div className="one-sub">Ready, will be added</div></div>
            <div className="one-card"><div className="ci-n ci-n-red">{c.fix}</div><div className="one-sub">Needs a fix</div></div>
            <div className="one-card"><div className="ci-n ci-n-amber">{c.registered}</div><div className="one-sub">Already registered</div></div>
            <div className="one-card"><div className="ci-n ci-n-muted">{c.noseat}</div><div className="one-sub">No free seat</div></div>
          </div>
          <div className="ci-grid ci-grid-2">
            <div>
              <div className="cs-table" role="table" aria-label="Rows in the file">
                <div className="cs-row cs-th ci-row" role="row">
                  <div role="columnheader">Row</div><div role="columnheader">Result</div><div role="columnheader">Name</div><div role="columnheader">Email</div><div role="columnheader">What we found</div>
                </div>
                {preview.rows.length === 0 && <div className="ci-foot">The file has a header row but no students.</div>}
                {preview.rows.slice(0, shown).map((r) => (
                  <div key={r.line} className={`cs-row ci-row ci-row-${r.status}`} role="row">
                    <div role="cell">{r.line}</div>
                    <div role="cell"><span className={PILL[r.status].cls}>{PILL[r.status].label}</span></div>
                    <div role="cell">{r.name}</div>
                    <div role="cell">{r.email}</div>
                    <div role="cell">{r.finding}</div>
                  </div>
                ))}
                {preview.rows.length > shown && (
                  <div className="ci-foot">Showing {shown} of {preview.rows.length} rows &middot; <button type="button" className="one-btn one-btn-ghost" onClick={() => setShown((n) => n + STEP)}>Load {STEP} more</button></div>
                )}
              </div>
            </div>
            <div className="one-card">
              <div className="one-eyebrow">Before you import</div>
              <div className="ci-rule"><span>✓</span><span>Only the {c.ready} Ready rows are added, using {c.ready} of your {preview.free} free seats.</span></div>
              <div className="ci-rule"><span>✓</span><span>{plural(c.ready, "invite email", "invite emails")} will be sent.</span></div>
              <div className="ci-rule"><span>✓</span><span>Rows with a problem are left out. Download them, fix them, upload again.</span></div>
              <div className="ci-side-b">
                <button type="button" className="one-btn" onClick={doImport} disabled={busy || c.ready === 0}>Import {plural(c.ready, "student", "students")}</button>
                <button type="button" className="one-btn one-btn-ghost" disabled={problems(preview.rows).length === 0} onClick={() => save("rows-to-fix.csv", toCsv(["name", "email", "row", "result", "what we found"], problems(preview.rows).map((r) => [r.name, r.email, r.line, PILL[r.status].label, r.finding])))}>Download rows to fix ({problems(preview.rows).length})</button>
                <button type="button" className="one-btn one-btn-ghost" onClick={reset} disabled={busy}>Choose another file</button>
              </div>
            </div>
          </div>
        </>
      )}

      {step === 3 && run && (
        <>
          <div className="ci-done" role="status">
            <span className="ci-done-i" aria-hidden="true">✓</span>
            <div>
              <div className="ci-done-t">Import finished</div>
              <div className="one-sub">
                {plural(run.added, "student was", "students were")} added to your chapter. {plural(run.emailsSent, "invite email was", "invite emails were")} sent.
                {run.copyLink > 0 && ` ${run.copyLink} ${run.copyLink === 1 ? "is" : "are"} waiting for you to copy ${run.copyLink === 1 ? "its" : "their"} invite link because ${run.limitReached ? "the daily email limit was reached" : emailProblemText(run.emailProblem).charAt(0).toLowerCase() + emailProblemText(run.emailProblem).slice(1).replace(/\.$/, "")}.`}
              </div>
            </div>
          </div>
          <div className="ci-results">
            <div className="one-card"><div className="ci-rn ci-n-free">{run.added}</div><div className="ci-rl">Added</div><div className="one-sub">Now on Seats and invites as Invited.</div></div>
            <div className="one-card"><div className="ci-rn ci-n-blue">{run.emailsSent}</div><div className="ci-rl">Invite emails sent</div><div className="one-sub">Delivered to the students.</div></div>
            <div className="one-card"><div className="ci-rn ci-n-amber">{run.copyLink}</div><div className="ci-rl">Copy invite link</div><div className="one-sub">{run.limitReached || !run.emailProblem ? "Daily email limit reached. Copy and send on WhatsApp." : `${emailProblemText(run.emailProblem)} Copy and send on WhatsApp.`}</div></div>
            <div className="one-card"><div className="ci-rn ci-n-red">{run.notImported.fix + run.notImported.registered + run.notImported.noseat}</div><div className="ci-rl">Not imported</div><div className="one-sub">{plural(run.notImported.fix, "needs a fix", "need a fix")}, {run.notImported.registered} already registered, {plural(run.notImported.noseat, "had no free seat", "had no free seat")}.</div></div>
          </div>
          <div className="ci-actions">
            <Link className="one-btn" href="/college/seats">Open Seats and invites</Link>
            <button type="button" className="one-btn one-btn-ghost" onClick={copyPending}>Copy all pending invites</button>
            <button type="button" className="one-btn one-btn-ghost" onClick={() => save("import-report.csv", toCsv(["row", "result", "name", "email", "what we found"], run.rows.map((r) => [r.line, r.added ? "Added" : PILL[r.status].label, r.name, r.email, r.finding])))}>Download full report (CSV)</button>
            <button type="button" className="one-btn one-btn-ghost" onClick={reset}>Import another file</button>
          </div>
          <div aria-live="polite">
            {note && <div role="status" className="one-notice" style={{ marginTop: 14 }}><div className="one-notice-icon" aria-hidden="true">i</div><div><b>{note}</b></div></div>}
            {manual && <textarea className="seat-copybox" readOnly value={manual} onFocus={(e) => e.currentTarget.select()} aria-label="Message to copy" style={{ marginTop: 12 }} />}
          </div>
        </>
      )}
    </div>
  );
}
