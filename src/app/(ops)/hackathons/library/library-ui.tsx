"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LIBRARY_TYPES } from "@/lib/validation/library";
import { removeFileAction, toggleUseAction } from "./actions";

export function AddFilesForm({ chapters }: { chapters: { id: string; name: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const files = fd.getAll("file").filter((f): f is File => f instanceof File && f.size > 0);
    if (files.length === 0) return setMsg({ ok: false, text: "Choose at least one file." });
    setBusy(true);
    setMsg(null);
    let added = 0;
    for (const f of files) {
      const one = new FormData();
      for (const [k, v] of fd.entries()) if (k !== "file") one.append(k, v);
      one.append("file", f);
      const res = await fetch("/api/library/upload", { method: "POST", body: one });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setBusy(false);
        if (added) router.refresh();
        return setMsg({ ok: false, text: `${f.name}: ${body.error ?? "Upload failed."}${added ? ` (${added} added before it.)` : ""}` });
      }
      added += 1;
    }
    setBusy(false);
    form.reset();
    setMsg({ ok: true, text: `${added} file${added === 1 ? "" : "s"} added.` });
    router.refresh();
  }
  return (
    <form onSubmit={submit} className="one-card" aria-labelledby="lib-add-h">
      <h2 id="lib-add-h" style={{ marginTop: 0 }}>Add files</h2>
      <div className="one-field"><label htmlFor="lib-type">Type <span aria-hidden="true">*</span></label>
        <select id="lib-type" name="type" className="one-input" required defaultValue="">
          <option value="" disabled>Choose a type</option>
          {Object.entries(LIBRARY_TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
        </select></div>
      <div className="one-field"><label htmlFor="lib-label">Label</label><input id="lib-label" name="label" className="one-input" maxLength={80} placeholder="e.g. Batch 2026 skill assessments" /></div>
      <div className="one-field"><label htmlFor="lib-chapter">Chapter</label>
        <select id="lib-chapter" name="chapterId" className="one-input" defaultValue=""><option value="">All chapters</option>{chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <div className="one-field"><label><input type="checkbox" name="consent" /> Members agreed to their information being used for suggestions</label>
        <p className="one-help">A file without this tick is stored but never used.</p></div>
      <div className="one-field"><label htmlFor="lib-file">Files <span aria-hidden="true">*</span></label>
        <input id="lib-file" name="file" type="file" multiple required className="one-input" accept=".xlsx,.xls,.csv,.txt,.md,.json" />
        <p className="one-help">.xlsx, .xls, .csv, .txt, .md or .json, up to 4 MB each.</p></div>
      {msg && <div role={msg.ok ? "status" : "alert"} className={msg.ok ? "flash" : "one-error"}>{msg.text}</div>}
      <div className="one-actions"><button className="one-btn" type="submit" disabled={busy}>{busy ? "Uploading…" : "Add files"}</button></div>
    </form>
  );
}

export function UseToggle({ k, label, hint, enabled }: { k: string; label: string; hint: string; enabled: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  return (
    <div className="one-card" style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
      <div><b>{label}</b><div className="one-help">{hint}</div>{err && <div role="alert" className="one-error">{err}</div>}</div>
      <label><input type="checkbox" role="switch" checked={enabled} disabled={pending} onChange={(e) => start(async () => setErr((await toggleUseAction(k, e.target.checked)).error ?? ""))} /> {enabled ? "On" : "Off"}</label>
    </div>
  );
}

export function RemoveButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  const [sure, setSure] = useState(false);
  if (!sure) return <button type="button" className="one-btn one-btn-ghost" onClick={() => setSure(true)}>Remove</button>;
  return <span>Remove {name}? <button type="button" className="one-btn" disabled={pending} onClick={() => start(async () => { await removeFileAction(id); })}>Yes, remove</button> <button type="button" className="one-btn one-btn-ghost" onClick={() => setSure(false)}>Keep</button></span>;
}
