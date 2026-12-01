"use client";
import { useCallback, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { cropOutputSize } from "@/lib/media";

// Drag and zoom crop (DC-045, as in OSF). Opens over the form, no browser pop-up. Keyboard: arrow keys move, the slider zooms.
async function cropToBlob(file: File, area: Area): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const out = cropOutputSize(area);
  const c = document.createElement("canvas");
  c.width = out.width;
  c.height = out.height;
  c.getContext("2d")!.drawImage(bmp, area.x, area.y, area.width, area.height, 0, 0, out.width, out.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("crop failed"))), "image/webp", 0.9));
}

export function CropDialog({ file, src, aspect, round, title, onDone, onCancel }: { file: File; src: string; aspect: number; round: boolean; title: string; onDone: (blob: Blob) => void; onCancel: () => void }) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const onComplete = useCallback((_: Area, px: Area) => setArea(px), []);

  async function save() {
    if (!area) return;
    setBusy(true); setError("");
    try { onDone(await cropToBlob(file, area)); } catch { setError("That picture could not be cropped. Try another file."); setBusy(false); }
  }

  return (
    <div className="crop-overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="crop-card">
        <h3 style={{ marginTop: 0 }}>{title}</h3>
        <div className="crop-stage">
          <Cropper image={src} crop={crop} zoom={zoom} aspect={aspect} cropShape={round ? "round" : "rect"} showGrid={!round} onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={onComplete} />
        </div>
        <div className="one-field" style={{ marginTop: 12 }}>
          <label htmlFor="crop-zoom">Zoom</label>
          <input id="crop-zoom" type="range" min={1} max={3} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
        </div>
        {error && <div role="alert" className="one-error">{error}</div>}
        <div className="one-actions">
          <button type="button" className="one-btn" disabled={busy || !area} onClick={save}>{busy ? "Saving…" : "Use this crop"}</button>
          <button type="button" className="one-btn one-btn-ghost" disabled={busy} onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
