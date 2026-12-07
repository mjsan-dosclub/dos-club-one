"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, downloadPost } from "@/components/api";
import { useToast } from "@/components/toast";
import type { MasterOptions } from "@/server/masters";
import type { StudentRow } from "@/server/students";
import { DeleteDialog, StatusDialog } from "./students-table";

// Super Admin Students list, board 102 (DC-215, DC-216). Server-side filters, search and paging; 25 rows a page.
type Col = { key: "studentCode" | "email" | "phone" | "chapter" | "department" | "graduationYear" | "status"; label: string; fr: string };
const NAME_FR = "1.2fr";
const COLS: Col[] = [
  { key: "studentCode", label: "Code", fr: "1.7fr" },
  { key: "email", label: "Email", fr: "1.7fr" },
  { key: "phone", label: "Phone", fr: "1.4fr" },
  { key: "chapter", label: "Chapter", fr: "1.5fr" },
  { key: "department", label: "Department", fr: "1.2fr" },
  { key: "graduationYear", label: "Grad. year", fr: "0.7fr" },
  { key: "status", label: "Status", fr: "1fr" },
];
const PAGE_SIZE = 25;
type Filters = { q: string; chapterId: string; departmentId: string; degreeId: string; statusId: string; graduationYear: string };
const NO_FILTERS: Filters = { q: "", chapterId: "", departmentId: "", degreeId: "", statusId: "", graduationYear: "" };
const TONE: Record<string, string> = { primary: "one-badge-ok", accent: "one-badge-info", deep: "one-badge-warn", muted: "one-badge-muted" };
const n = (v: number) => v.toLocaleString("en-IN");

function body(f: Filters) {
  const arr = (v: string) => (v ? [v] : undefined);
  return { q: f.q.trim() || undefined, chapterId: arr(f.chapterId), departmentId: arr(f.departmentId), degreeId: arr(f.degreeId), statusId: arr(f.statusId), graduationYear: f.graduationYear ? [Number(f.graduationYear)] : undefined, deleted: false };
}

function Check({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <label className="sl-cb">
      <input type="checkbox" className="sl-cb-in" checked={checked} onChange={onChange} aria-label={label} />
      <span className="sl-box" aria-hidden="true">✓</span>
    </label>
  );
}

function Pill({ id, label, value, onChange, options }: { id: string; label: string; value: string; onChange: (v: string) => void; options: { id: string; label: string }[] }) {
  return (
    <label className="sl-pill" htmlFor={id}>
      <span className="sl-pill-k">{label}</span>
      <select id={id} className="sl-pill-sel" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      <span className="sl-caret" aria-hidden="true">▾</span>
    </label>
  );
}

export function StudentsList({ options, initialHidden }: { options: MasterOptions; initialHidden: string[] }) {
  const toast = useToast();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: { rows: StudentRow[]; total: number }; error?: string } | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set(initialHidden));
  const [colsOpen, setColsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [statusOpen, setStatusOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const reqBody = useMemo(() => ({ ...body(filters), page, pageSize: PAGE_SIZE, sort: "createdAt", dir: "asc" }), [filters, page]);
  const key = `${JSON.stringify(reqBody)}#${reload}`;
  const retry = useCallback(() => setReload((x) => x + 1), []);

  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => (f.q === searchText ? f : { ...f, q: searchText }));
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchText]);

  useEffect(() => {
    let live = true;
    api<{ rows: StudentRow[]; total: number }>("/api/students/query", { body: reqBody }).then((r) => {
      if (live) setResult(r.ok ? { key, data: r.data } : { key, error: r.error });
    });
    return () => {
      live = false;
    };
  }, [reqBody, key]);

  const loading = result?.key !== key;
  const rows = result?.data?.rows ?? [];
  const total = result?.data?.total ?? 0;
  const error = !loading ? (result?.error ?? null) : null;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const anyFilter = Object.values(filters).some(Boolean);
  const visible = COLS.filter((c) => !hidden.has(c.key));
  // Board order: Code, Name, then the rest.
  const hasCode = visible.some((c) => c.key === "studentCode");
  const rest = visible.filter((c) => c.key !== "studentCode");
  const template = `28px ${hasCode ? "1.7fr " : ""}${NAME_FR} ${rest.map((c) => c.fr).join(" ")}`;
  const setF = (k: keyof Filters, v: string) => {
    setFilters((f) => ({ ...f, [k]: v }));
    setPage(1);
    setSelected(new Set());
  };
  const clearFilters = () => {
    setSearchText("");
    setFilters(NO_FILTERS);
    setPage(1);
    setSelected(new Set());
  };
  const toggle = (id: string) => setSelected((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  const years = useMemo(() => {
    const y = new Date().getFullYear();
    return Array.from({ length: 12 }, (_, i) => ({ id: String(y - 5 + i), label: String(y - 5 + i) }));
  }, []);
  const selection = { mode: "ids" as const, ids: [...selected] };

  async function saveHidden(next: Set<string>) {
    setHidden(next);
    await api("/api/me/table-prefs", { method: "PUT", body: { hiddenColumns: [...next], pageSize: PAGE_SIZE } });
  }
  async function download() {
    const cols = ["studentCode", "fullName", ...visible.map((c) => c.key)];
    const err = await downloadPost("/api/students/export", { filter: { ...body(filters) }, columns: cols }, "students.csv");
    toast({ message: err ?? `Exported ${n(total)} students` });
  }

  return (
    <div className="sl">
      <div className="sl-bar">
        <label htmlFor="student-search" className="sr-only">Search students</label>
        <input id="student-search" className="sl-search" placeholder="Search name, email, phone or code" value={searchText} onChange={(e) => setSearchText(e.target.value)} autoComplete="off" />
        <span className="sl-grow" />
        <div className="sl-rel">
          <button type="button" className="one-btn one-btn-ghost" aria-expanded={colsOpen} onClick={() => setColsOpen((o) => !o)}>Columns</button>
          {colsOpen && (
            <div className="sl-card sl-panel" role="group" aria-label="Columns">
              <div className="one-eyebrow">Columns</div>
              <div className="sl-cols">
                {[{ key: "studentCode", label: "Code" }, { key: "fullName", label: "Name" }, ...COLS.slice(1)].map((c) => (
                  <label key={c.key} className="sl-col">
                    {c.key === "fullName" ? <span className="sl-box sl-box-on sl-box-fixed" aria-hidden="true">✓</span> : <Check checked={!hidden.has(c.key)} label={c.label} onChange={() => { const x = new Set(hidden); if (x.has(c.key)) x.delete(c.key); else x.add(c.key); void saveHidden(x); }} />}
                    <span>{c.label}</span>
                    {c.key === "fullName" && <span className="sl-always">always shown</span>}
                  </label>
                ))}
              </div>
              <div className="sl-note">Export uses the columns and filters you see. It is logged.</div>
            </div>
          )}
        </div>
        <button type="button" className="one-btn one-btn-ghost" disabled={!total} onClick={() => setExportOpen(true)}>Export</button>
      </div>

      <div className="sl-filters">
        <Pill id="f-chapter" label="Chapter" value={filters.chapterId} onChange={(v) => setF("chapterId", v)} options={options.chapters} />
        <Pill id="f-dept" label="Department" value={filters.departmentId} onChange={(v) => setF("departmentId", v)} options={options.departments} />
        <Pill id="f-deg" label="Degree" value={filters.degreeId} onChange={(v) => setF("degreeId", v)} options={options.degrees} />
        <Pill id="f-status" label="Status" value={filters.statusId} onChange={(v) => setF("statusId", v)} options={options.statuses} />
        <Pill id="f-year" label="Grad. year" value={filters.graduationYear} onChange={(v) => setF("graduationYear", v)} options={years} />
        <button type="button" className="sl-clear" onClick={clearFilters}>Clear filters</button>
      </div>

      {exportOpen && (
        <div className="sl-card sl-state sl-wide sl-gapb" role="status">
          <div className="one-eyebrow">Export</div>
          <div className="sl-state-t">Export ready to download</div>
          <div className="sl-sub">Your file has {n(total)} students and the columns you chose. The export is logged.</div>
          <div className="sl-state-btns">
            <button type="button" className="one-btn" onClick={async () => { await download(); setExportOpen(false); }}>Download CSV</button>
            <button type="button" className="one-btn one-btn-ghost" onClick={() => setExportOpen(false)}>Close</button>
          </div>
        </div>
      )}

      {selected.size > 0 && (
        <div className="sl-sel" role="region" aria-label="Selected students">
          <span className="sl-sel-n">{n(selected.size)} selected</span>
          <span className="sl-grow" />
          <button type="button" className="one-btn one-btn-ghost" onClick={() => setStatusOpen(true)}>Change status</button>
          <button type="button" className="one-btn one-btn-ghost" onClick={() => setDeleteOpen(true)}>Move to Recycle bin</button>
          <button type="button" className="sl-clear" onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      )}

      {error ? (
        <div className="sl-card sl-state sl-wide" role="alert">
          <div className="one-eyebrow">Could not load</div>
          <div className="sl-state-t sl-bad">We could not load the students</div>
          <div className="sl-sub">Nothing was changed. Try again.</div>
          <div className="sl-state-btn"><button type="button" className="one-btn" onClick={retry}>Try again</button></div>
        </div>
      ) : loading && !result?.data ? (
        <div className="sl-card sl-skel sl-wide" aria-busy="true" aria-label="Loading students">
          <div className="one-eyebrow">Loading</div>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="sl-skel-row">
              {["14%", "22%", "30%", "18%"].map((w) => <div key={w} className="sl-bar-s" style={{ width: w }} />)}
            </div>
          ))}
        </div>
      ) : total === 0 ? (
        anyFilter ? (
          <div className="sl-card sl-state sl-wide">
            <div className="one-eyebrow">No match</div>
            <div className="sl-state-t">No student matches</div>
            <div className="sl-sub">Change the search or the filters.</div>
            <div className="sl-state-btn"><button type="button" className="one-btn one-btn-ghost" onClick={clearFilters}>Clear filters</button></div>
          </div>
        ) : (
          <div className="sl-card sl-state sl-wide">
            <div className="one-eyebrow">No students yet</div>
            <div className="sl-state-t">No students yet</div>
            <div className="sl-sub">Students appear here after a chapter adds them. There is no Add student button on this page.</div>
            <div className="sl-state-btn"><Link className="one-btn" href="/chapters">Go to Chapters</Link></div>
          </div>
        )
      ) : (
        <div className="sl-table" role="table" aria-label="Students" aria-busy={loading}>
          <div className="sl-th" role="row" style={{ gridTemplateColumns: template }}>
            <div role="columnheader" aria-label="Select" />
            {hasCode && <div role="columnheader">Code</div>}
            <div role="columnheader">Name</div>
            {rest.map((c) => <div key={c.key} role="columnheader">{c.label}</div>)}
          </div>
          {rows.map((r) => (
            <div key={r.id} className="sl-row" role="row" data-testid="student-row" style={{ gridTemplateColumns: template }}>
              <div role="cell"><Check checked={selected.has(r.id)} onChange={() => toggle(r.id)} label={`Select ${r.fullName}`} /></div>
              {hasCode && <div role="cell"><span className="sl-code">{r.studentCode}</span></div>}
              <div role="cell"><Link className="sl-name" href={`/students/${r.studentCode}`}>{r.fullName}</Link></div>
              {rest.map((c) => (
                <div key={c.key} role="cell">
                  {c.key === "email" ? <span className="sl-mut">{r.email}</span>
                    : c.key === "chapter" ? (r.chapterId ? <Link className="sl-link" href={`/chapters/${r.chapterId}`}>{r.chapter}</Link> : <span className="sl-mut">—</span>)
                    : c.key === "status" ? <span className={`one-badge ${TONE[r.statusColor ?? ""] ?? "one-badge-muted"}`}>{r.status}</span>
                    : r[c.key]}
                </div>
              ))}
            </div>
          ))}
          <div className="sl-foot" role="row">
            <span role="cell" data-testid="result-count" aria-live="polite">Showing {n((page - 1) * PAGE_SIZE + 1)} to {n(Math.min(page * PAGE_SIZE, total))} of {n(total)}</span>
            <span role="cell" className="sl-pager">
              <button type="button" className="one-btn one-btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span className="sl-page">Page {n(page)} of {n(pages)}</span>
              <button type="button" className="one-btn one-btn-ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
            </span>
          </div>
        </div>
      )}

      {statusOpen && (
        <StatusDialog
          open={statusOpen}
          onOpenChange={setStatusOpen}
          count={selected.size}
          statuses={options.statuses.filter((s) => s.isActive)}
          onConfirm={async (statusId, reason) => {
            const r = await api<{ updated: number; skipped: number }>("/api/students/bulk/status", { body: { selection, statusId, reason: reason || undefined } });
            if (!r.ok) return r.error;
            toast({ message: `Updated status for ${r.data.updated} student(s)${r.data.skipped ? ` · ${r.data.skipped} skipped` : ""}` });
            setStatusOpen(false);
            setSelected(new Set());
            retry();
            return null;
          }}
        />
      )}
      {deleteOpen && (
        <DeleteDialog
          recycleWording
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          count={selected.size}
          onConfirm={async (confirmText) => {
            const r = await api<{ deleted: number }>("/api/students/bulk/delete", { body: { selection, confirmText } });
            if (!r.ok) return r.error;
            setDeleteOpen(false);
            setSelected(new Set());
            toast({ message: `Moved ${r.data.deleted} student(s) to the Recycle bin` });
            retry();
            return null;
          }}
        />
      )}
    </div>
  );
}
