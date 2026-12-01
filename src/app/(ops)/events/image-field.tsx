"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import type { ImageKind } from "@/lib/media";

// Picture upload for the event form (DC-038, DC-044). The browser shrinks the picture first (the request limit is 4 MB), the server checks the
// real file type, crops it from the centre to the shape and stores it. The form only sends this field when it changed, so an old picture stays.
const MAX_SIDE = 2000;

async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("shrink failed"))), "image/webp", 0.9));
}

export function ImageField({ name, label, kind, current, help, error }: { name: string; label: string; kind: ImageKind; current: string; help?: string; error?: string }) {
  const [value, setValue] = useState<string | null>(null); // null = unchanged
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const shown = value === null ? current : value;
  const wide = kind !== "profile";

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true); setMsg("");
    try {
      const blob = await shrink(file);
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
      if (input.current) input.current.value = "";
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
          <input id={`${name}-file`} ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="one-input" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} />
          {shown && <button type="button" className="one-btn one-btn-ghost" disabled={busy} onClick={() => setValue("")}>Remove</button>}
        </div>
      </div>
      <div className={error || msg ? "one-error" : "one-help"} role={msg ? "alert" : undefined}>{busy ? "Uploading…" : error ?? msg ?? help ?? ""}</div>
    </div>
  );
}
