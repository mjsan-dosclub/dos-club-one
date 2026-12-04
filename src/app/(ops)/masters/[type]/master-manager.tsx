"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { api, downloadGet } from "@/components/api";
import { Field } from "@/components/field";
import { Drawer, Modal } from "@/components/modal";
import { StatusChip } from "@/components/states";
import { useToast } from "@/components/toast";
import { MASTER_LABELS, STATUS_COLOR_TOKENS, type MasterType } from "@/lib/validation/masters";
import type { MasterRow } from "@/server/masters";

type FieldDef = { key: string; label: string; kind?: "text" | "bool" | "select" | "date" | "number" | "list"; options?: string[]; required?: boolean; hint?: string };

const FIELDS: Record<MasterType, FieldDef[]> = {
  institutions: [
    { key: "name", label: "Name", required: true },
    { key: "shortCode", label: "Short code" },
    { key: "city", label: "City" },
    { key: "state", label: "State" },
    { key: "isPartner", label: "Academic partner", kind: "bool", hint: "Partner-college students get priority for international internships: they're listed first and badged when you assign students." },
  ],
  degrees: [
    { key: "name", label: "Name", required: true, hint: "e.g. B.E., B.Tech, MCA" },
    { key: "level", label: "Level", kind: "select", options: ["UG", "PG", "DIPLOMA"], required: true },
  ],
  departments: [
    { key: "name", label: "Name", required: true },
    { key: "shortCode", label: "Short code", hint: "Also used to match uploads" },
    { key: "aliases", label: "Aliases", kind: "list", hint: "Separate with ; e.g. CSE; Computer Science; Comp Sci" },
  ],
  statuses: [
    { key: "name", label: "Name", required: true },
    { key: "color", label: "Chip colour", kind: "select", options: [...STATUS_COLOR_TOKENS] },
    { key: "isActiveState", label: "Counts as active", kind: "bool" },
  ],
};

function display(v: unknown) {
  if (v === null || v === undefined || v === "") return <span className="hint">—</span>;
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (Array.isArray(v)) return v.length ? v.join(", ") : <span className="hint">—</span>;
  return String(v);
}

const PER_PAGE = [10, 25, 50];
const COLS: Record<MasterType, string> = { institutions: ".4fr 2fr .7fr 1fr 1fr .8fr .7fr .8fr 1.2fr", degrees: ".4fr 2fr 1fr .7fr .8fr 1.2fr", departments: ".4fr 2fr .8fr 2fr .7fr .8fr 1.2fr", statuses: ".4fr 2fr 1fr 1fr .7fr .8fr 1.2fr" };

export function MasterManager({ type, rows, editable }: { type: MasterType; rows: MasterRow[]; editable: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const label = MASTER_LABELS[type];
  const defs = type === "institutions" ? FIELDS.institutions : FIELDS[type];
  const [editing, setEditing] = useState<null | { id?: string; row?: MasterRow; values: Record<string, unknown> }>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<null | { row: MasterRow; count: number }>(null);
  const [confirm, setConfirm] = useState<null | { kind: "deactivate" | "delete"; row: MasterRow }>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [showInactive, setShowInactive] = useState(true);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(25);

  const q = search.trim().toLowerCase();
  const visible = rows.filter((r) => (showInactive || r.isActive) && (!q || [r.label, ...Object.values(r.fields).map((v) => (Array.isArray(v) ? v.join(" ") : String(v ?? "")))].some((t) => t.toLowerCase().includes(q))));
  const sorted = sort ? [...visible].sort((x, y) => { const g = (r: MasterRow) => (sort.key === "usage" ? r.usage : r.fields[sort.key] ?? ""); const a = g(x), b = g(y); return (typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b))) * sort.dir; }) : visible;
  const pages = Math.max(1, Math.ceil(sorted.length / per));
  const cur = Math.min(page, pages);
  const shown = sorted.slice((cur - 1) * per, cur * per);
  const head = (key: string, text: string, sortable = true) => <div role="columnheader">{sortable ? <button type="button" onClick={() => setSort((s) => (s?.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }))}>{text} ⇅</button> : text}</div>;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const body: Record<string, unknown> = {};
    for (const d of defs) {
      const v = editing.values[d.key];
      body[d.key] = d.kind === "bool" ? !!v : d.kind === "list" ? (Array.isArray(v) ? v : String(v ?? "")) : v === "" || v === null ? undefined : v;
    }
    const r = editing.id ? await api(`/api/masters/${type}/${editing.id}`, { method: "PUT", body }) : await api(`/api/masters/${type}`, { body });
    if (!r.ok) { setErrors(r.fields ?? {}); setFormError(r.error); return; }
    toast({ message: editing.id ? "Saved" : `${label.singular} added` });
    setEditing(null);
    router.refresh();
  }
  async function setActive(row: MasterRow, isActive: boolean) {
    const r = await api(`/api/masters/${type}/${row.id}`, { method: "PATCH", body: { isActive } });
    toast({ message: r.ok ? `${row.label} ${isActive ? "activated" : "deactivated"}` : r.error });
    setBlocked(null); setConfirm(null);
    router.refresh();
  }
  async function remove(row: MasterRow) {
    setConfirm(null);
    const r = await api(`/api/masters/${type}/${row.id}`, { method: "DELETE" });
    if (!r.ok && r.status === 409) return setBlocked({ row, count: Number((r.data as { inUse?: number }).inUse ?? 0) });
    toast({ message: r.ok ? `${row.label} deleted` : r.error });
    router.refresh();
  }
  const open = (row?: MasterRow) => { setErrors({}); setFormError(null); setMenu(null); setEditing(row ? { id: row.id, row, values: { ...row.fields } } : { values: type === "statuses" ? { isActiveState: true } : {} }); };
  const cols = COLS[type];

  return (
    <section>
      <div className="ms-bar">
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600, marginRight: 8 }}>{label.plural}</h2>
        <input className="one-input ms-search" type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={`Search ${label.plural.toLowerCase()} by name, code or city`} aria-label={`Search ${label.plural.toLowerCase()}`} />
        <label className="ms-check"><input type="checkbox" checked={showInactive} onChange={(e) => { setShowInactive(e.target.checked); setPage(1); }} /> Show inactive</label>
        {editable && (
          <>
            {type !== "statuses" && <button type="button" className="one-btn one-btn-ghost" onClick={() => setImportOpen(true)}>Import CSV</button>}
            <button type="button" className="one-btn" onClick={() => open()}>Add {label.singular.toLowerCase()}</button>
          </>
        )}
      </div>

      <div className="ms-two">
        <div>
      {rows.length === 0 ? (
        <div className="one-card ms-state"><div className="one-eyebrow">Empty</div><h3>No {label.plural.toLowerCase()} yet</h3><p>Add the first one, or import many from a CSV file.</p>{editable && <div style={{ marginTop: 12 }}><button type="button" className="one-btn" onClick={() => open()}>Add {label.singular.toLowerCase()}</button></div>}</div>
      ) : (
        <div className="one-card ms-table" role="table" aria-label={label.plural} data-testid="master-table">
          <div className="ms-row ms-th" role="row" style={{ gridTemplateColumns: cols }}>
            <div role="columnheader">S.No</div>
            {defs.map((d, i) => head(d.key, d.label, i === 0 || d.kind === "number" || d.key === "shortCode" || d.key === "city"))}
            {head("usage", "Students")}
            <div role="columnheader">Status</div>
            {editable && <div role="columnheader" style={{ textAlign: "right" }}>Actions</div>}
          </div>
          {shown.length === 0 && <div className="ms-state" role="row"><p>No {label.plural.toLowerCase()} match this search.</p></div>}
          {shown.map((r, i) => (
            <div key={r.id} className="ms-row" role="row" style={{ gridTemplateColumns: cols }} data-testid="master-row">
              <div role="cell">{(cur - 1) * per + i + 1}</div>
              {defs.map((d) => (
                <div key={d.key} role="cell" style={d.key === "name" || d.key === "batchCode" ? { fontWeight: 600 } : undefined}>
                  {d.key === "color" && r.fields.color ? <StatusChip name={String(r.fields.color)} color={String(r.fields.color)} /> : d.kind === "bool" ? <span className={`ms-pill ${r.fields[d.key] ? "ms-pill-yes" : "ms-pill-off"}`}>{r.fields[d.key] ? (d.key === "isPartner" ? "Partner" : "Yes") : "No"}</span> : display(r.fields[d.key])}
                </div>
              ))}
              <div role="cell">{r.usage}</div>
              <div role="cell"><span className={`ms-pill ${r.isActive ? "ms-pill-on" : "ms-pill-off"}`}>{r.isActive ? "Active" : "Inactive"}</span></div>
              {editable && (
                <div role="cell" className="ms-actions">
                  <button type="button" className="one-btn one-btn-ghost ms-edit" onClick={() => open(r)}>Edit</button>
                  <button type="button" className="one-btn one-btn-ghost ms-more" aria-haspopup="menu" aria-expanded={menu === r.id} onClick={() => setMenu(menu === r.id ? null : r.id)}>More ▾</button>
                  {menu === r.id && (
                    <div className="ms-menu" role="menu">
                      <button type="button" role="menuitem" onClick={() => { setMenu(null); if (r.isActive) setConfirm({ kind: "deactivate", row: r }); else void setActive(r, true); }}>{r.isActive ? "Deactivate" : "Activate"}</button>
                      <button type="button" role="menuitem" className="ms-danger" onClick={() => { setMenu(null); if (r.usage > 0) setBlocked({ row: r, count: r.usage }); else setConfirm({ kind: "delete", row: r }); }}>Delete</button>
                    </div>)}
                </div>)}
            </div>
          ))}
        </div>
      )}

      {rows.length > 0 && (
        <div className="ms-foot">
          <span>Showing {sorted.length ? (cur - 1) * per + 1 : 0} to {Math.min(cur * per, sorted.length)} of {sorted.length}</span>
          <div className="ms-pages" role="navigation" aria-label="Pages">
            <button type="button" disabled={cur === 1} onClick={() => setPage(cur - 1)}>Prev</button>
            {Array.from({ length: pages }, (_, k) => k + 1).filter((n) => n === 1 || n === pages || Math.abs(n - cur) <= 1).map((n, k, all) => (
              <span key={n} style={{ display: "contents" }}>{k > 0 && n - all[k - 1]! > 1 && <span>…</span>}<button type="button" className={n === cur ? "ms-page-on" : undefined} aria-current={n === cur ? "page" : undefined} onClick={() => setPage(n)}>{n}</button></span>))}
            <button type="button" disabled={cur === pages} onClick={() => setPage(cur + 1)}>Next</button>
          </div>
          <label>Per page: <select className="one-input" style={{ width: "auto", display: "inline-block", minHeight: 32, padding: "0 8px" }} value={per} onChange={(e) => { setPer(Number(e.target.value)); setPage(1); }}>{PER_PAGE.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
        </div>
      )}
        </div>
      <section className="one-card ms-help" aria-labelledby="ms-fields"><div className="one-eyebrow" id="ms-fields">Fields by master</div><p className="one-help">What each master holds (the existing fields, unchanged)</p>
        <dl>
          <dt>Institutions</dt><dd>Name*, Short code, City, State, Academic partner (yes or no)</dd>
          <dt>Degrees</dt><dd>Name* (for example B.E., B.Tech, MCA), Level* (UG, PG or Diploma)</dd>
          <dt>Departments</dt><dd>Name*, Short code (also used to match uploads), Aliases (separate with ;)</dd>
                              <dt>Student Statuses</dt><dd>Name*, Chip colour (from the fixed colour list), Counts as active (yes or no)</dd>
        </dl></section>
      </div>

      <Drawer open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title={editing?.id ? `Edit ${label.singular.toLowerCase()}` : `Add ${label.singular.toLowerCase()}`}>
        {editing && (
          <form onSubmit={save} noValidate style={{ display: "grid", gap: "0.9rem" }}>
            {formError && <div className="banner" role="alert" style={{ background: "var(--danger-wash)" }}>⚠ {formError}</div>}
            {defs.map((d) => {
              const id = `m-${d.key}`;
              const v = editing.values[d.key];
              const setV = (nv: unknown) => setEditing((e) => (e ? { ...e, values: { ...e.values, [d.key]: nv } } : e));
              if (d.kind === "bool")
                return (
                  <div key={d.key} style={{ display: "grid", gap: "0.2rem" }}>
                    <label style={{ display: "flex", gap: "0.5rem", alignItems: "center", fontWeight: 600 }}><input type="checkbox" className="checkbox" checked={!!v} onChange={(e) => setV(e.target.checked)} aria-describedby={d.hint ? `${id}-hint` : undefined} /> {d.label}</label>
                    {d.hint && <span className="hint" id={`${id}-hint`}>{d.hint}</span>}
                  </div>
                );
              return (
                <Field key={d.key} id={id} label={d.label} required={d.required} error={errors[d.key]} hint={d.hint}>
                  {d.kind === "select" ? (
                    <select id={id} className="select" value={String(v ?? "")} onChange={(e) => setV(e.target.value)}>
                      <option value="">{d.required ? "Choose…" : "None"}</option>
                      {d.options!.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input id={id} className="input" type={d.kind === "date" ? "date" : d.kind === "number" ? "number" : "text"} value={Array.isArray(v) ? v.join("; ") : String(v ?? "")} onChange={(e) => setV(e.target.value)} aria-invalid={!!errors[d.key]} />
                  )}
                </Field>
              );
            })}
            {editing.row && editing.row.usage > 0 && <div className="ms-panel-note"><b>{editing.row.usage} students use this value.</b> It cannot be deleted. Deactivate it to stop new students picking it; existing records keep it.</div>}
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button type="submit" className="one-btn">Save changes</button>
              <button type="button" className="one-btn one-btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
            </div>
          </form>
        )}
      </Drawer>

      <Modal open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} title={confirm?.kind === "delete" ? `Delete ${confirm.row.label}?` : `Deactivate ${confirm?.row.label ?? ""}?`}
        description={confirm?.kind === "delete" ? "No students use it, so it can be deleted for good. This cannot be undone. The delete is written to the Audit log." : confirm ? `New students will not be able to pick it. The ${confirm.row.usage} students who already have it keep it. You can activate it again.` : undefined}>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <button type="button" className="one-btn one-btn-ghost" onClick={() => setConfirm(null)}>Cancel</button>
          {confirm && <button type="button" className="one-btn" onClick={() => (confirm.kind === "delete" ? remove(confirm.row) : setActive(confirm.row, false))}>{confirm.kind === "delete" ? "Delete" : "Deactivate"}</button>}
        </div>
      </Modal>

      <Modal open={!!blocked} onOpenChange={(o) => !o && setBlocked(null)} title="Delete blocked" description={blocked ? `In use by ${blocked.count} students. "${blocked.row.label}" cannot be deleted. Deactivate it instead: it disappears from new-student drop-downs and existing records keep it.` : undefined}>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <button type="button" className="one-btn one-btn-ghost" onClick={() => setBlocked(null)}>Cancel</button>
          {blocked?.row.isActive && <button type="button" className="one-btn" onClick={() => setActive(blocked.row, false)} data-testid="deactivate-instead">Deactivate</button>}
        </div>
      </Modal>

      {type !== "statuses" && <ImportDialog type={type} open={importOpen} onOpenChange={setImportOpen} onDone={() => router.refresh()} />}
    </section>
  );
}

type Preview = { dryRun: boolean; summary: { total: number; valid: number; duplicates: number; errors: number; imported?: number }; rows: { rowNo: number; values: Record<string, string>; status: string; message?: string }[] };

const IMPORT_MAX_ROWS = 1000;
type ImportProblem = { title: string; hint: string } | null;

/** Board 84: the same steps as before (Download template, Choose file, Preview, then Import or Cancel), in the One theme. */
function ImportDialog({ type, open, onOpenChange, onDone }: { type: MasterType; open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [problem, setProblem] = useState<ImportProblem>(null);
  const [busy, setBusy] = useState(false);
  const label = MASTER_LABELS[type];
  const fileInput = useRef<HTMLInputElement>(null);
  const reset = () => { setPreview(null); setFile(null); setProblem(null); };

  async function choose(f: File | null) {
    setPreview(null);
    setProblem(null);
    setFile(f);
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) { setProblem({ title: "Please choose a .csv file", hint: "Preview stays disabled." }); setFile(null); return; }
    const rows = (await f.text()).split(/\r?\n/).filter((l) => l.trim() !== "").length - 1;
    if (rows > IMPORT_MAX_ROWS) { setProblem({ title: `This file has ${rows.toLocaleString("en-IN")} rows`, hint: `The limit is ${IMPORT_MAX_ROWS.toLocaleString("en-IN")} rows. Split the file.` }); setFile(null); }
  }
  async function send(dryRun: boolean) {
    if (!file) return;
    setBusy(true);
    setProblem(null);
    const form = new FormData();
    form.set("file", file);
    form.set("dryRun", String(dryRun));
    const r = await api<Preview>(`/api/masters/${type}/import`, { form });
    setBusy(false);
    if (!r.ok) return setProblem({ title: "We could not read this file", hint: "Nothing was imported. Choose the file again." });
    if (dryRun) return setPreview(r.data);
    const { imported = 0 } = r.data.summary;
    const dup = preview?.summary.duplicates ?? 0;
    const err = preview?.summary.errors ?? 0;
    const skipped = [dup ? `${dup} ${dup === 1 ? "duplicate" : "duplicates"}` : "", err ? `${err} ${err === 1 ? "error" : "errors"}` : ""].filter(Boolean).join(" and ");
    toast({ message: `${imported} ${(imported === 1 ? label.singular : label.plural).toLowerCase()} imported${skipped ? `, ${skipped} skipped` : ""}.` });
    onOpenChange(false);
    reset();
    onDone();
  }
  return (
    <Modal open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) reset(); }} title={`Import ${label.plural.toLowerCase()}`} description={`Upload a CSV, review the preview, then confirm. Duplicates are flagged, never merged. Max ${IMPORT_MAX_ROWS.toLocaleString("en-IN")} rows.`} wide>
      <div className="imp">
        <div className="imp-bar">
          <button type="button" className="one-btn one-btn-ghost" onClick={() => downloadGet(`/api/masters/${type}/template`, `${type}-template.csv`)}>Download template</button>
          <button type="button" className="one-btn one-btn-ghost" onClick={() => fileInput.current?.click()}>Choose file</button>
          <input ref={fileInput} id="master-file" type="file" aria-label="CSV file" accept=".csv" className="sr-only" onChange={(e) => { void choose(e.target.files?.[0] ?? null); e.target.value = ""; }} />
          <span className="one-help">{file?.name ?? "No file chosen"}</span>
        </div>
        {problem && <div role="alert" className="ms-panel-note" style={{ background: "var(--one-red-tint)" }}><b style={{ color: "var(--one-red)" }}>{problem.title}</b><br />{problem.hint}</div>}
        {preview && (
          <>
            <div className="imp-sum" data-testid="master-import-summary">
              {preview.summary.valid} valid · {preview.summary.duplicates} {preview.summary.duplicates === 1 ? "duplicate" : "duplicates"} · {preview.summary.errors} {preview.summary.errors === 1 ? "error" : "errors"} (of {preview.summary.total})
            </div>
            <div className="imp-table">
              <div className="imp-row imp-th"><span>Row</span><span>Result</span><span>Values</span><span>Message</span></div>
              {preview.rows.map((r) => (
                <div key={r.rowNo} className="imp-row">
                  <span className="mono">{r.rowNo}</span>
                  <span><span className={`one-badge ${r.status === "VALID" ? "one-badge-ok" : r.status === "ERROR" ? "one-badge-danger" : "one-badge-warn"}`}>{r.status.toLowerCase()}</span></span>
                  <span>{Object.values(r.values).filter(Boolean).join(" · ") || "—"}</span>
                  <span>{r.message}</span>
                </div>
              ))}
            </div>
          </>
        )}
        <div className="one-actions" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="one-btn one-btn-ghost" onClick={() => onOpenChange(false)}>Cancel</button>
          {!preview ? (
            <button type="button" className="one-btn" disabled={!file || busy} onClick={() => send(true)}>{busy ? "Checking…" : "Preview"}</button>
          ) : (
            <button type="button" className="one-btn" disabled={busy || preview.summary.valid === 0} onClick={() => send(false)}>{busy ? "Importing…" : `Import ${preview.summary.valid}`}</button>
          )}
        </div>
      </div>
    </Modal>
  );
}
