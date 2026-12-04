"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import type { ImageKind } from "@/lib/media";
import { CropDialog } from "./crop-dialog";

// Picture upload (DC-038, DC-044, DC-045, DC-049): a dotted drop zone like the OSF form that says what is allowed. Click it or drop a file on it, then drag and zoom to crop.
// The browser sends the cropped picture, the server checks the real file type and crops again to the exact shape. The form only sends this field when it changed.
const MAX_MB = 10;

export function ImageField({ name, label, hint, kind, current, error, mark, placeholder, row }: { name: string; label: string; hint: string; kind: ImageKind; current: string; error?: string; mark?: React.ReactNode; placeholder?: string; row?: { initials: string; note: string } }) {
  const [value, setValue] = useState<string | null>(null); // null = unchanged
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [over, setOver] = useState(false);
  const [pending, setPending] = useState<{ file: File; src: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const shown = value === null ? current : value;
  const wide = kind !== "profile";

  function choose(file: File | undefined) {
    if (!file) return;
    setMsg("");
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) setMsg("Use a JPG, PNG or WebP picture.");
    else if (file.size > MAX_MB * 1024 * 1024) setMsg(`That picture is larger than ${MAX_MB} MB.`);
    else { setPending({ file, src: URL.createObjectURL(file) }); return; }
    if (input.current) input.current.value = "";
  }
  function close() {
    if (pending) URL.revokeObjectURL(pending.src);
    setPending(null);
    if (input.current) input.current.value = "";
  }
  async function upload(blob: Blob) {
    close();
    setBusy(true);
    setMsg("");
    try {
      const fd = new FormData();
      fd.set("file", new File([blob], "picture.webp", { type: "image/webp" }));
      fd.set("kind", kind);
      const r = await fetch("/api/events/media", { method: "POST", body: fd });
      const j = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!r.ok || !j.url) throw new Error(j.error ?? "The picture could not be uploaded.");
      setValue(j.url);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "The picture could not be uploaded.");
    } finally {
      setBusy(false);
    }
  }

  const fileInput = <input id={`${name}-file`} ref={input} type="file" accept="image/jpeg,image/png,image/webp" className={shown ? "sr-only" : "ef-drop-input"} disabled={busy} onChange={(e) => choose(e.target.files?.[0])} />;
  if (row) {
    // Board 29b: a round picture (or the initials), Choose photo, Remove photo and one line of help, all on one row.
    return (
      <div className="sp-photo-block">
        <div className="sp-photo-row">
          {value !== null && <input type="hidden" name={name} value={value} />}
          {shown ? <Image src={shown} alt={label} unoptimized width={80} height={80} className="sp-photo-lg" /> : <span className="sp-photo-lg" aria-hidden="true">{row.initials}</span>}
          {fileInput}
          <button type="button" className="one-btn one-btn-ghost" disabled={busy} onClick={() => input.current?.click()}>Choose photo</button>
          <button type="button" className="one-btn one-btn-link" disabled={busy} onClick={() => setValue("")}>Remove photo</button>
          <span className="sp-photo-note">{row.note}</span>
        </div>
        {(busy || error || msg) && <div className={error || msg ? "one-error" : "one-help"} role={msg ? "alert" : undefined}>{busy ? "Uploading…" : error ?? msg}</div>}
        {pending && <CropDialog file={pending.file} src={pending.src} aspect={1} round title={`Crop ${label.toLowerCase()}`} onDone={upload} onCancel={close} />}
      </div>
    );
  }
  return (
    <div className="one-field">
      <label htmlFor={`${name}-file`}>{placeholder ? <>{hint}{mark}</> : label}</label>
      {value !== null && <input type="hidden" name={name} value={value} />}
      {shown ? (
        <div className="ef-drop ef-drop-has">
          <Image src={shown} alt={label} unoptimized width={wide ? 220 : 96} height={wide ? 124 : 96} className={wide ? "ev-img-wide" : "ev-img-round"} />
          <div className="seat-actions">
            <button type="button" className="one-btn one-btn-ghost" disabled={busy} onClick={() => input.current?.click()}>Change photo</button>
            <button type="button" className="one-btn one-btn-danger" disabled={busy} onClick={() => setValue("")}>Remove</button>
          </div>
        </div>
      ) : placeholder ? (
        <div className={`cf-upload${over ? " ef-drop-over" : ""}`} onDragOver={() => setOver(true)} onDragLeave={() => setOver(false)} onDrop={() => setOver(false)}>
          {fileInput}
          <span aria-hidden="true">{placeholder}</span>
        </div>
      ) : (
        <div className={`ef-drop${over ? " ef-drop-over" : ""}`} onDragOver={() => setOver(true)} onDragLeave={() => setOver(false)} onDrop={() => setOver(false)}>
          {fileInput}
          <div className="ef-drop-in" aria-hidden="true">
            <svg width="34" height="34" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" /></svg>
            <b>{hint}</b>
            <span>Click to choose, or drop a picture here</span>
            <span>JPG, PNG or WebP · up to {MAX_MB} MB</span>
          </div>
        </div>
      )}
      {shown && fileInput}
      {pending && <CropDialog file={pending.file} src={pending.src} aspect={wide ? 16 / 9 : 1} round={!wide} title={`Crop ${label.toLowerCase()}`} onDone={upload} onCancel={close} />}
      <div className={error || msg ? "one-error" : "one-help"} role={msg ? "alert" : undefined}>{busy ? "Uploading…" : error ?? msg ?? ""}</div>
    </div>
  );
}
