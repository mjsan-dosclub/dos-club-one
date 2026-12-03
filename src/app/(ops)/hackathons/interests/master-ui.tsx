"use client";
import { useActionState, useState, useTransition } from "react";
import { GROUPS } from "@/server/zing-lists";
import { activeAction, addInterestAction, mergeAction, renameAction, tagAction, type MasterState } from "./actions";

type Row = { id: string; group: string; name: string; active: boolean; following: number; tagged: number };

export function MasterTable({ rows, group }: { rows: Row[]; group: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<MasterState>({});
  const [edit, setEdit] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [merge, setMerge] = useState<string | null>(null);
  const [into, setInto] = useState("");
  const go = (fn: () => Promise<MasterState>) => start(async () => { setMsg(await fn()); setEdit(null); setMerge(null); });
  const mine = rows.filter((r) => r.group === group);
  return (
    <div>
      {msg.error && <div role="alert" className="one-error">{msg.error}</div>}
      {msg.ok && <div role="status" className="flash"><span className="flash-icon" aria-hidden="true">✓</span><span>{msg.ok}</span></div>}
      {mine.length === 0 ? <p className="one-muted">No interests in this group. Add the first one with the form.</p> : (
        <div className="dt" role="table" aria-label="Interests">
          <div className="dt-row dt-head" role="row" style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr 2fr" }}><div role="columnheader">Interest</div><div role="columnheader">Status</div><div role="columnheader">Members following</div><div role="columnheader">Hackathons tagged</div><div role="columnheader">Actions</div></div>
          {mine.map((r) => (
            <div key={r.id} className="dt-row" role="row" style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr 2fr" }}>
              <div role="cell">{edit === r.id ? <input aria-label={`New name for ${r.name}`} className="one-input" value={name} onChange={(e) => setName(e.target.value)} /> : <b>{r.name}</b>}</div>
              <div role="cell">{r.active ? "Active" : "Hidden"}</div><div role="cell">{r.following}</div><div role="cell">{r.tagged}</div>
              <div role="cell" className="zing-actions">
                {edit === r.id ? (<><button className="one-btn" disabled={pending} onClick={() => go(() => renameAction(r.id, name))}>Save</button><button className="one-btn one-btn-ghost" onClick={() => setEdit(null)}>Cancel</button></>)
                  : merge === r.id ? (<><select aria-label={`Merge ${r.name} into`} className="one-input" value={into} onChange={(e) => setInto(e.target.value)}><option value="">Merge into…</option>{mine.filter((o) => o.id !== r.id).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select><button className="one-btn" disabled={pending || !into} onClick={() => go(() => mergeAction(r.id, into))}>Merge</button><button className="one-btn one-btn-ghost" onClick={() => setMerge(null)}>Cancel</button></>)
                  : (<><button className="one-btn one-btn-ghost" onClick={() => { setEdit(r.id); setName(r.name); }}>Rename</button><button className="one-btn one-btn-ghost" disabled={pending} onClick={() => go(() => activeAction(r.id, !r.active))}>{r.active ? "Hide" : "Show"}</button><button className="one-btn one-btn-ghost" onClick={() => { setMerge(r.id); setInto(""); }}>Merge</button></>)}
              </div>
            </div>))}
        </div>)}
    </div>
  );
}

export function AddForm({ group }: { group: string }) {
  const [s, run, pending] = useActionState<MasterState, FormData>(addInterestAction, {});
  return (
    <form action={run} className="one-card" aria-labelledby="ai-h"><h2 id="ai-h" style={{ marginTop: 0 }}>Add an interest</h2><p className="one-help">It appears in the student pickers at once.</p>
      <div className="one-field"><label htmlFor="ai-g">Group <span aria-hidden="true">*</span></label><select id="ai-g" name="group" className="one-input" defaultValue={group} key={group}>{GROUPS.map(([g, l]) => <option key={g} value={g}>{l}</option>)}</select></div>
      <div className="one-field"><label htmlFor="ai-n">Name <span aria-hidden="true">*</span></label><input id="ai-n" name="name" className="one-input" placeholder="e.g. Space tech" maxLength={40} required /><p className="one-help">Keep it short. Students see this exact name.</p></div>
      <div className="one-field"><label htmlFor="ai-d">Description</label><input id="ai-d" name="description" className="one-input" placeholder="One line, shown to students" maxLength={120} /></div>
      {s.error && <div role="alert" className="one-error">{s.error}</div>}{s.ok && <div role="status" className="flash"><span className="flash-icon" aria-hidden="true">✓</span><span>{s.ok}</span></div>}
      <div className="one-actions"><button className="one-btn" type="submit" disabled={pending}>Add interest</button></div></form>
  );
}

export function TagRow({ t, interests }: { t: { id: string; name: string; hackathons: number }; interests: { id: string; name: string }[] }) {
  const [pending, start] = useTransition();
  const [pick, setPick] = useState("");
  const [err, setErr] = useState("");
  const go = (a: "map" | "add" | "ignore") => start(async () => setErr((await tagAction(t.id, a, pick || undefined)).error ?? ""));
  return (
    <div className="zing-row"><span><b>{t.name}</b> · {t.hackathons} hackathon{t.hackathons === 1 ? "" : "s"}{err && <span role="alert" className="one-error"> {err}</span>}</span>
      <span className="zing-actions"><select aria-label={`Map ${t.name} to an interest`} className="one-input" value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Map to an interest</option>{interests.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <button className="one-btn" disabled={pending || !pick} onClick={() => go("map")}>Map</button><button className="one-btn one-btn-ghost" disabled={pending} onClick={() => go("add")}>Add as new</button><button className="one-btn one-btn-ghost" disabled={pending} onClick={() => go("ignore")}>Ignore</button></span></div>
  );
}
