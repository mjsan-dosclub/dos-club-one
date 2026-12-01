"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import type { ImageKind } from "@/lib/media";
import { CropDialog } from "./crop-dialog";

// Picture upload for the event form (DC-038, DC-044, DC-045). The person drags and zooms to crop, the browser sends the cropped picture (the request
// limit is 4 MB), the server checks the real file type, crops again to the exact shape and stores it. The form only sends this field when it
// changed, so an old picture stays.
export function ImageField({ name, label, kind, current, help, error }: { name: string; label: string; kind: ImageKind; current: string; help?: string; error?: string }) {
  const [value, setValue] = useState<string | null>(null); // null = unchanged
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [pending, setPending] = useState<{ file: File; src: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const shown = value === null ? current : value;
  const wide = kind !== "profile";

  function choose(file: File | undefined) {
    if (!file) return;
    setMsg("");
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setMsg("Use a JPG, PNG or WebP picture.");
      if (input.current) input.current.value = "";
      return;
    }
    setPending({ file, src: URL.createObjectURL(file) });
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

  return (
    <div className="one-field">
      <label htmlFor={`${name}-file`}>{label}<span className="one-muted" style={{ fontWeight: 400 }}> optional</span></label>
      {value !== null && <input type="hidden" name={name} value={value} />}
      <div className="ev-image">
        {shown ? (
          <Image src={shown} alt={label} unoptimized width={wide ? 200 : 96} height={wide ? 113 : 96} className={wide ? "ev-img-wide" : "ev-img-round"} />
        ) : (
          <div className={wide ? "ev-img-wide ev-img-empty" : "ev-img-round ev-img-empty"} aria-hidden="true" />
        )}
        <div className="seat-actions">
          <input id={`${name}-file`} ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="one-input" disabled={busy} onChange={(e) => choose(e.target.files?.[0])} />
          {shown && <button type="button" className="one-btn one-btn-ghost" disabled={busy} onClick={() => setValue("")}>Remove</button>}
        </div>
      </div>
      {pending && <CropDialog file={pending.file} src={pending.src} aspect={wide ? 16 / 9 : 1} round={!wide} title={`Crop ${label.toLowerCase()}`} onDone={upload} onCancel={close} />}
      <div className={error || msg ? "one-error" : "one-help"} role={msg ? "alert" : undefined}>{busy ? "Uploading…" : error ?? msg ?? help ?? ""}</div>
    </div>
  );
}
