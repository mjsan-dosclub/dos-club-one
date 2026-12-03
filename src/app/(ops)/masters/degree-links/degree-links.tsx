"use client";
import { useState, useTransition } from "react";
import { saveDegreeLinksAction } from "./actions";
import type { DegreeLinkRow, DepartmentChoice } from "@/server/degree-links";

type Note = { kind: "saved" | "error"; title: string; text: string } | null;

/** Two panes (board 83): degrees on the left, the departments of the chosen degree on the right, one Save per degree. Nothing ticked = every department. */
export function DegreeLinks({ degrees, departments }: { degrees: DegreeLinkRow[]; departments: DepartmentChoice[] }) {
  const [saved, setSaved] = useState<Record<string, string[]>>(() => Object.fromEntries(degrees.map((d) => [d.id, d.departmentIds])));
  const [pickedId, setPickedId] = useState(degrees[0]?.id ?? "");
  const [draft, setDraft] = useState<Set<string>>(new Set(degrees[0]?.departmentIds ?? []));
  const [dq, setDq] = useState("");
  const [gq, setGq] = useState("");
  const [note, setNote] = useState<Note>(null);
  const [pending, start] = useTransition();
  const deg = degrees.find((d) => d.id === pickedId);
  if (!deg) return <div className="one-card ms-state"><h3>No degrees yet</h3><p>Add them under Degrees first.</p></div>;
  const base = new Set(saved[deg.id] ?? []);
  const dirty = base.size !== draft.size || [...draft].some((x) => !base.has(x));
  const pick = (id: string) => { setPickedId(id); setDraft(new Set(saved[id] ?? [])); setDq(""); setNote(null); };
  const toggle = (id: string) => setDraft((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const q = dq.trim().toLowerCase();
  const list = departments.filter((d) => !q || d.name.toLowerCase().includes(q));
  const gl = degrees.filter((d) => !gq.trim() || d.name.toLowerCase().includes(gq.trim().toLowerCase()));
  const n = (c: number) => `${c} ${c === 1 ? "department" : "departments"}`;

  const save = () => {
    const fd = new FormData(); fd.set("degreeId", deg.id); for (const id of draft) fd.append("departmentIds", id);
    start(async () => {
      const r = await saveDegreeLinksAction({}, fd);
      if (r.error) { setNote({ kind: "error", title: `We could not save ${deg.name}`, text: "Nothing was changed. Try again." }); return; }
      setSaved((s) => ({ ...s, [deg.id]: [...draft] }));
      setNote({ kind: "saved", title: `${deg.name} saved`, text: draft.size === 0 ? "This degree now offers every department." : `${n(draft.size)} are now linked.`.replace("1 department are", "1 department is") });
    });
  };

  return (
    <div className="dg">
      <aside className="one-card dg-list" aria-label="Degrees">
        <input className="one-input" type="search" value={gq} onChange={(e) => setGq(e.target.value)} placeholder="Search degrees" aria-label="Search degrees" />
        {gl.map((d) => { const c = (saved[d.id] ?? []).length; return (
          <button key={d.id} type="button" className={`dg-item${d.id === deg.id ? " dg-on" : ""}`} aria-current={d.id === deg.id ? "true" : undefined} onClick={() => pick(d.id)}><span>{d.name}</span><small>{c === 0 ? "All departments" : n(c)}</small></button>); })}
      </aside>
      <div>
        <section className="one-card dg-panel" aria-labelledby="dg-h">
          <div className="dg-top">
            <div><h2 id="dg-h">{deg.name}</h2><p>{draft.size === 0 ? `Nothing ticked for ${deg.name}. ${deg.name} offers every department.` : `${draft.size} of ${departments.length} departments chosen. Students who pick ${deg.name} see only these.`}</p></div>
            {dirty && <span className="ms-pill ms-pill-yes">Unsaved changes</span>}
          </div>
          <div className="dg-tools">
            <input className="one-input" style={{ flex: "1 1 220px" }} type="search" value={dq} onChange={(e) => setDq(e.target.value)} placeholder="Search departments" aria-label="Search departments" />
            <button type="button" className="one-btn one-btn-ghost" onClick={() => setDraft(new Set(departments.map((d) => d.id)))}>Select all</button>
            <button type="button" className="one-btn one-btn-ghost" onClick={() => setDraft(new Set())}>Clear all</button>
          </div>
          <div className="dg-grid" role="group" aria-label={`Departments offered by ${deg.name}`}>
            {list.map((d) => <label key={d.id}><input type="checkbox" checked={draft.has(d.id)} onChange={() => toggle(d.id)} /> {d.name}{!d.isActive ? " (inactive)" : ""}</label>)}
            {list.length === 0 && <p className="one-help">No department matches this search.</p>}
          </div>
          {note && <div role={note.kind === "error" ? "alert" : "status"} className="ms-panel-note" style={{ background: note.kind === "error" ? "var(--one-red-tint)" : "var(--one-green-tint)" }}><b style={{ color: note.kind === "error" ? "var(--one-red)" : undefined }}>{note.title}</b><br />{note.text}</div>}
          <div className="one-actions"><button type="button" className="one-btn" onClick={save} disabled={pending || !dirty}>{pending ? "Saving…" : `Save ${deg.name}`}</button><button type="button" className="one-btn one-btn-ghost" onClick={() => setDraft(new Set(saved[deg.id] ?? []))} disabled={!dirty || pending}>Discard changes</button></div>
        </section>
        <section className="one-card ms-help" style={{ marginTop: 16 }}><div className="one-eyebrow">How it works</div>
          {["Pick a degree on the left, tick its departments on the right, save once.", "A degree with nothing ticked offers every department.", "The student profile only shows departments the degree offers; the server refuses any other.", "Each save is written to the Audit log (master.degree_departments)."].map((t) => <div key={t} className="bk-li"><span aria-hidden="true">✓</span><span>{t}</span></div>)}</section>
      </div>
    </div>
  );
}
