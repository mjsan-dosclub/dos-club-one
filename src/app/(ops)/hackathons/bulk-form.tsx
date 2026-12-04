"use client";
import Link from "next/link";
import { useRef, useState, useTransition, type DragEvent } from "react";
import { BULK_COLUMNS, REQUIRED_COLUMNS, OPTIONAL_COLUMNS, MAX_ROWS, MAX_BYTES } from "./bulk-columns";
import { checkBulkAction, importBulkAction } from "./actions";
import type { BulkCheck, BulkResult, BulkRow, BulkRowStatus } from "@/server/hackathons";

// Bulk upload, one page for every module (canvas 79, 80, 81): Choose file, Check rows (nothing saved), Result.
// Only the module name, columns and where rows go change; today only Hackathons uses it.
const PAGE = 20;
const FORMATS: Record<string, string> = { ONLINE: "Online", IN_PERSON: "In person", HYBRID: "Hybrid" };
const LABEL: Record<BulkRowStatus, string> = { ready: "Ready", fix: "Needs fix", skip: "Skipped" };
const OUTCOME: Record<BulkRowStatus, string> = { ready: "Added", fix: "Not imported", skip: "Skipped" };
type Problem = { eyebrow: string; title: string; help: string; template?: boolean };

function describe(msg: string): Problem {
  const cols = /^The file needs these columns: (.+)\.$/.exec(msg);
  if (cols) { const l = cols[1]!.split(", "); return { eyebrow: "Missing column", title: l.length === 1 ? `Column ${l[0]} is missing` : `Columns ${l.join(", ")} are missing`, help: `The file must have all ${REQUIRED_COLUMNS.length} required columns. Download the template to see them.`, template: true }; }
  if (/no rows/i.test(msg)) return { eyebrow: "Empty file", title: "No rows found", help: "The file has a header row but no events." };
  const big = /^This file has (\d+) rows/.exec(msg);
  if (big) return { eyebrow: "Too large", title: `This file has ${big[1]} rows`, help: `The limit is ${MAX_ROWS} rows. Split the file and upload it in parts.` };
  if (/too large/i.test(msg)) return { eyebrow: "Too large", title: "This file is too large", help: "200 KB at most. Split the file and upload it in parts." };
  return { eyebrow: "Wrong file", title: msg.replace(/\.$/, ""), help: "Save the file as CSV (UTF-8) and choose it again." };
}

// A cell that starts with = + - @ is made safe for spreadsheets (CLAUDE.md section 6).
const cell = (v: string) => { const t = /^[=+\-@]/.test(v) ? `'${v}` : v; return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
const csvOf = (head: string[], rows: string[][]) => [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
function save(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
const rowsList = (n: number[]) => (n.length === 1 ? `Row ${n[0]} had` : `Rows ${n.length > 5 ? `${n.slice(0, 5).join(", ")} and ${n.length - 5} more` : n.length === 2 ? `${n[0]} and ${n[1]}` : `${n.slice(0, -1).join(", ")} and ${n.at(-1)}`} had`) + " a problem.";

function Stepper({ step }: { step: 1 | 2 | 3 | 4 }) {
  const labels = ["Choose file", "Check rows", "Result"];
  return (
    <ol className="bk-steps" aria-label="Steps">
      {labels.map((l, i) => (
        <li key={l} className={step === i + 1 ? "bk-on" : step > i + 1 ? "bk-done" : undefined} aria-current={step === i + 1 ? "step" : undefined}>
          <span className="bk-dot">{step > i + 1 ? "✓" : i + 1}</span><span>{l}</span>
        </li>))}
    </ol>
  );
}

function Pill({ s, children }: { s: BulkRowStatus | "added"; children: string }) { return <span className={`bk-pill bk-pill-${s}`}>{children}</span>; }

export function BulkForm() {
  const [file, setFile] = useState<File | null>(null);
  const [check, setCheck] = useState<BulkCheck | null>(null);
  const [result, setResult] = useState<BulkResult | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [failed, setFailed] = useState(false);
  const [, startBusy] = useTransition();
  const [drag, setDrag] = useState(false);
  const [filter, setFilter] = useState<BulkRowStatus | "all">("all");
  const [shown, setShown] = useState(PAGE);
  const [phase, setPhase] = useState<"reading" | "importing" | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const reset = () => { setFile(null); setCheck(null); setResult(null); setProblem(null); setFailed(false); setFilter("all"); setShown(PAGE); if (input.current) input.current.value = ""; };
  const template = () => save("hackathons-template.csv", csvOf([...BULK_COLUMNS], []));

  const pick = (f: File | undefined) => {
    if (!f) return;
    reset();
    if (!/\.csv$/i.test(f.name)) { setProblem({ eyebrow: "Wrong file type", title: "Please choose a .csv file", help: "Excel files (.xlsx) need to be saved as CSV (UTF-8) first." }); return; }
    if (f.size > MAX_BYTES) { setProblem(describe("The file is too large")); return; }
    setFile(f);
    setPhase("reading");
    const fd = new FormData(); fd.set("file", f);
    startBusy(async () => {
      const r = await checkBulkAction(fd);
      setPhase(null);
      if (r.error || !r.check) { setProblem({ eyebrow: "Problem with the file", title: r.error ?? "The file could not be read", help: "Choose the file again." }); return; }
      if (r.check.fileError) { setProblem(describe(r.check.fileError)); return; }
      setCheck(r.check);
    });
  };
  const drop = (e: DragEvent) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); };

  const runImport = () => {
    if (!file) return;
    setFailed(false); setPhase("importing");
    const fd = new FormData(); fd.set("file", file);
    startBusy(async () => {
      const r = await importBulkAction(fd);
      setPhase(null);
      if (r.error || !r.result || r.result.fileError) { setFailed(true); return; }
      setResult(r.result); setShown(PAGE);
    });
  };

  const fixRows = (rows: BulkRow[]) => rows.filter((r) => r.status === "fix" && r.raw);
  const downloadFix = (rows: BulkRow[]) => save("rows-to-fix.csv", csvOf([...BULK_COLUMNS, "problem"], fixRows(rows).map((r) => [...BULK_COLUMNS.map((c) => r.raw![c] ?? ""), r.message])));
  const downloadReport = (rows: BulkRow[]) => save("bulk-report.csv", csvOf(["row", "outcome", "title", "reason"], rows.map((r) => [String(r.row), OUTCOME[r.status], r.title, r.message])));

  const step = result ? 4 : check ? 2 : 1;
  const sub = result ? `Import result for ${file?.name ?? "the file"}.` : check ? "Check the rows before anything is saved." : "Add many hackathons at once from a CSV file.";
  return (
    <div className="bk">
      <div className="bk-head">
        <div><h1>Bulk upload</h1><p>{sub}</p></div>
        {check && !result && <button className="one-btn one-btn-ghost" type="button" onClick={reset}>Choose another file</button>}
      </div>
      <div className="bk-module"><span className="bk-pill bk-pill-mod">Module: Hackathons</span><span>Same page for every module. Only the title, columns and where rows go change.</span></div>
      <Stepper step={step} />
      <input ref={input} type="file" accept=".csv,text/csv" hidden onChange={(e) => pick(e.target.files?.[0])} aria-label="CSV file" />

      {!check && !result && !phase && (
        <>
          <div className="bk-two">
            <div className="bk-col">
              <div className={`bk-drop${drag ? " bk-drop-on" : ""}`} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={drop}>
                <b>Drop your CSV file here</b>
                <p>or choose it from your computer. UTF-8, up to {MAX_ROWS} rows, one event per row.</p>
                <div className="bk-btns"><button className="one-btn" type="button" onClick={() => input.current?.click()}>Choose file</button><button className="one-btn one-btn-ghost" type="button" onClick={template}>Download template</button></div>
              </div>
              {problem && (
                <section className="one-card bk-card bk-prob" role="alert"><div className="one-eyebrow">{problem.eyebrow}</div><h3 className="bk-bad">{problem.title}</h3><p>{problem.help}</p>
                  <div className="bk-btns"><button className="one-btn one-btn-ghost" type="button" onClick={problem.template ? template : () => input.current?.click()}>{problem.template ? "Download template" : "Choose another file"}</button></div></section>)}
              <section className="one-card bk-card"><div className="one-eyebrow">Column guide</div>
                <p className="bk-guide"><b>Required:</b> <span className="one-mono">{REQUIRED_COLUMNS.join(", ")}</span></p>
                <p className="bk-guide"><b>Optional:</b> <span className="one-mono">{OPTIONAL_COLUMNS.join(", ")}</span></p>
                <p className="bk-hint">Format: Online, In person or Hybrid. Dates: YYYY-MM-DD. Registration status: Open, Upcoming, Closed or Ended.</p></section>
            </div>
            <section className="one-card bk-card"><div className="one-eyebrow">What happens next</div>
              {["You see every row checked before anything is saved.", "Rows go to the review queue. Nothing is published until approved.", "An event whose official URL is already listed is skipped.", "Rows with a problem are not imported. You can download them, fix them and upload again.", "The import is written to the Audit log."].map((t) => <div key={t} className="bk-li"><span aria-hidden="true">✓</span><span>{t}</span></div>)}</section>
          </div>
        </>
      )}

      {phase === "reading" && (
        <section className="one-card bk-card" role="status"><div className="one-eyebrow">Reading file</div><div className="bk-skel" style={{ width: "70%" }} /><div className="bk-skel" style={{ width: "45%" }} /><div className="bk-skel" style={{ width: "80%" }} /><p>Checking every row. Nothing is saved yet.</p></section>)}

      {check && !result && <Preview check={check} file={file?.name ?? ""} filter={filter} setFilter={(f) => { setFilter(f); setShown(PAGE); }} shown={shown} more={() => setShown((n) => n + PAGE)} importing={phase === "importing"} failed={failed} onImport={runImport} onFix={() => downloadFix(check.rows)} onReset={reset} />}

      {result && <Done result={result} shown={shown} more={() => setShown((n) => n + PAGE)} onReport={() => downloadReport(result.rows ?? [])} onFix={() => downloadFix(result.rows ?? [])} onAnother={reset} />}
    </div>
  );
}

function Preview(p: { check: BulkCheck; file: string; filter: BulkRowStatus | "all"; setFilter: (f: BulkRowStatus | "all") => void; shown: number; more: () => void; importing: boolean; failed: boolean; onImport: () => void; onFix: () => void; onReset: () => void }) {
  const { counts, rows } = p.check;
  const list = rows.filter((r) => p.filter === "all" || r.status === p.filter);
  const tabs: [BulkRowStatus | "all", string, number][] = [["all", "All", counts.read], ["ready", "Ready", counts.ready], ["fix", "Needs fix", counts.fix], ["skip", "Skipped", counts.skip]];
  const cols = ".5fr 1fr 1.5fr 1.2fr .9fr 1fr 2fr";
  return (
    <>
      <div className="bk-stats">
        <div className="one-card"><b>{counts.read}</b><span>Rows read from {p.file}</span></div>
        <div className="one-card"><b className="bk-ok">{counts.ready}</b><span>Ready to import</span></div>
        <div className="one-card"><b className="bk-bad">{counts.fix}</b><span>Need a fix, not imported</span></div>
        <div className="one-card"><b className="bk-warn">{counts.skip}</b><span>Will be skipped (already listed)</span></div>
      </div>
      <div className="bk-two bk-two-wide">
        <div>
          <div className="bk-tabs" role="tablist" aria-label="Show rows">{tabs.map(([k, l, n]) => <button key={k} type="button" role="tab" aria-selected={p.filter === k} className={p.filter === k ? "bk-tab-on" : undefined} onClick={() => p.setFilter(k)}>{l} · {n}</button>)}</div>
          <div className="one-card bk-table" role="table" aria-label="Rows checked">
            <div className="bk-row bk-rh" role="row" style={{ gridTemplateColumns: cols }}>{["Row", "Status", "Title", "Organizer", "Format", "Starts on", "What we found"].map((h) => <div key={h} role="columnheader">{h}</div>)}</div>
            {list.slice(0, p.shown).map((r) => (
              <div key={r.row} className={`bk-row${r.status === "fix" ? " bk-row-fix" : r.status === "skip" ? " bk-row-skip" : ""}`} role="row" style={{ gridTemplateColumns: cols }}>
                <div role="cell">{r.row}</div><div role="cell"><Pill s={r.status}>{LABEL[r.status]}</Pill></div><div role="cell">{r.title}</div><div role="cell">{r.organizer}</div>
                <div role="cell">{r.status === "fix" && !FORMATS[r.format.toUpperCase().replace(/[ -]/g, "_")] ? <b>{r.format}</b> : FORMATS[r.format.toUpperCase().replace(/[ -]/g, "_")] ?? r.format}</div>
                <div role="cell">{r.status === "fix" && /startsOn|Starts/i.test(r.message) ? <b>{r.startsOn}</b> : r.startsOn}</div><div role="cell">{r.message}</div>
              </div>))}
          </div>
          <div className="bk-foot">Showing {Math.min(p.shown, list.length)} of {list.length} rows{list.length > p.shown && <> · <button type="button" className="one-btn one-btn-ghost" onClick={p.more}>Load {PAGE} more</button></>}</div>
        </div>
        <section className="one-card bk-card">
          {counts.ready === 0 ? (<><div className="one-eyebrow">Nothing to import</div><h3 className="bk-bad">No row can be imported</h3><p>Every row needs a fix or is already listed.</p></>)
            : counts.fix === 0 && counts.skip === 0 ? (<><div className="one-eyebrow">All rows fine</div><h3>Every row is ready</h3><p>No problems found. Import {counts.ready} rows.</p></>)
            : (<><div className="one-eyebrow">Before you import</div>{[`Only the ${counts.ready} Ready rows are imported.`, "Needs fix rows are left out. Download them, fix them, upload again.", "Skipped rows change nothing that is already saved.", "Nothing is published. Rows wait in the review queue."].map((t) => <div key={t} className="bk-li"><span aria-hidden="true">✓</span><span>{t}</span></div>)}</>)}
          {p.failed && <div role="alert" className="bk-fail"><div className="one-eyebrow">Could not finish</div><h3 className="bk-bad">The import did not complete</h3><p>Nothing was imported. You can upload the same file again.</p></div>}
          {p.importing && <div role="status" className="bk-fail"><div className="one-eyebrow">Importing</div><div className="bk-skel" style={{ width: "60%" }} /><p>Saving {counts.ready} rows. Please keep this page open.</p></div>}
          <div className="bk-stack">
            {counts.ready > 0 && <button className="one-btn" type="button" onClick={p.onImport} disabled={p.importing}>{p.failed ? "Try again" : `Import ${counts.ready} rows`}</button>}
            {counts.fix > 0 && <button className="one-btn one-btn-ghost" type="button" onClick={p.onFix}>Download rows to fix ({counts.fix})</button>}
            <button className="one-btn one-btn-ghost" type="button" onClick={p.onReset} disabled={p.importing}>Choose another file</button>
          </div>
        </section>
      </div>
    </>
  );
}

function Done({ result, shown, more, onReport, onFix, onAnother }: { result: BulkResult; shown: number; more: () => void; onReport: () => void; onFix: () => void; onAnother: () => void }) {
  const rows = result.rows ?? [];
  const fix = rows.filter((r) => r.status === "fix");
  const cols = ".5fr 1fr 1.6fr 2.4fr";
  return (
    <>
      {result.created > 0 ? (
        <div className="bk-banner" role="status"><span className="bk-tick" aria-hidden="true">✓</span><div><b>Import finished</b><p>{result.created} hackathons were added to the review queue. Nothing is published until you approve it.</p></div></div>
      ) : (
        <section className="one-card bk-card" role="status"><div className="one-eyebrow">Nothing imported</div><h3>No rows were added</h3><p>Every row needed a fix or was already listed.</p></section>)}
      <div className="bk-stats bk-stats3">
        <div className="one-card"><b className="bk-ok">{result.created}</b><strong>Added to review queue</strong><span>Open the queue to approve them.</span></div>
        <div className="one-card"><b className="bk-warn">{result.skipped}</b><strong>Skipped</strong><span>Official URL was already listed. Nothing changed.</span></div>
        <div className="one-card"><b className="bk-bad">{fix.length}</b><strong>Not imported</strong><span>{fix.length ? rowsList(fix.map((r) => r.row)) : "Every row had no problem."}</span></div>
      </div>
      <div className="bk-two bk-two-wide">
        <div>
          <div className="one-card bk-table" role="table" aria-label="Import result">
            <div className="bk-row bk-rh" role="row" style={{ gridTemplateColumns: cols }}>{["Row", "Outcome", "Title", "Reason"].map((h) => <div key={h} role="columnheader">{h}</div>)}</div>
            {rows.slice(0, shown).map((r) => (
              <div key={r.row} className={`bk-row${r.status === "fix" ? " bk-row-fix" : r.status === "skip" ? " bk-row-skip" : ""}`} role="row" style={{ gridTemplateColumns: cols }}>
                <div role="cell">{r.row}</div><div role="cell"><Pill s={r.status === "ready" ? "added" : r.status}>{OUTCOME[r.status] === "Skipped" ? "Skipped" : r.status === "ready" ? "Added" : "Not imported"}</Pill></div><div role="cell">{r.title}</div><div role="cell">{r.message}</div>
              </div>))}
          </div>
          <p className="bk-more">Showing {Math.min(shown, rows.length)} of {rows.length} rows. The full list is in the report.{rows.length > shown && <> · <button type="button" className="one-link bk-linkbtn" onClick={more}>Load {PAGE} more</button></>}</p>
        </div>
        <section className="one-card bk-card"><div className="one-eyebrow">What next</div>
          <div className="bk-stack">
            {result.created > 0 && <Link className="one-btn" href="/hackathons/events?tab=review">Open review queue</Link>}
            <button className="one-btn one-btn-ghost" type="button" onClick={onReport}>Download full report (CSV)</button>
            {fix.length > 0 && <button className="one-btn one-btn-ghost" type="button" onClick={onFix}>Download rows to fix ({fix.length})</button>}
            <button className="one-btn one-btn-ghost" type="button" onClick={onAnother}>Upload another file</button>
          </div>
          <p className="bk-note">Saved in the Audit log: who uploaded, the file name, and the counts above. The file itself is not kept.</p>
        </section>
      </div>
    </>
  );
}
