"use client";
import { useEffect, useRef, useState } from "react";
import { formatHm, parseHm, toHm } from "@/lib/calendar";

// Our own time picker (DC-049), the twin of the date picker: a quiet field that opens when clicked anywhere on it, with hour, minute and AM / PM columns.
// It submits the time as HH:MM (24 hours) in a hidden input of the same name.
const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

export function TimePicker({ id, name, defaultValue = "", placeholder = "Select time", required, invalid, describedBy }: { id: string; name: string; defaultValue?: string; placeholder?: string; required?: boolean; invalid?: boolean; describedBy?: string }) {
  const init = parseHm(defaultValue);
  const [value, setValue] = useState(init ? defaultValue : "");
  const [open, setOpen] = useState(false);
  const [h, setH] = useState(init?.h12 ?? 7);
  const [mm, setMm] = useState(init?.mm ?? 0);
  const [ap, setAp] = useState<"AM" | "PM">(init?.ap ?? "PM");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);

  const apply = (nh: number, nm: number, nap: "AM" | "PM") => { setH(nh); setMm(nm); setAp(nap); setValue(toHm(nh, nm, nap)); };
  const minutes = MINUTES.includes(mm) ? MINUTES : [...MINUTES, mm].sort((a, b) => a - b); // keep an odd saved minute selectable

  return (
    <div className="dp" ref={box} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <input type="hidden" name={name} value={value} />
      <button id={id} type="button" className={`one-input dp-btn${value ? "" : " dp-empty"}`} aria-haspopup="dialog" aria-expanded={open} data-invalid={invalid || undefined} aria-describedby={describedBy} onClick={() => { if (!value) apply(h, mm, ap); setOpen(!open); }}>
        <span>{value ? formatHm(value) : placeholder}</span>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 4.5V8l2.5 1.5" /></svg>
      </button>
      {open && (
        <div className="dp-pop tp-pop" role="dialog" aria-label="Choose a time">
          <div className="tp-cols">
            <div className="tp-col" role="group" aria-label="Hour">{HOURS.map((x) => <button key={x} type="button" className={`dp-day tp-opt${x === h ? " dp-sel" : ""}`} aria-pressed={x === h} onClick={() => apply(x, mm, ap)}>{x}</button>)}</div>
            <div className="tp-col" role="group" aria-label="Minute">{minutes.map((x) => <button key={x} type="button" className={`dp-day tp-opt${x === mm ? " dp-sel" : ""}`} aria-pressed={x === mm} onClick={() => apply(h, x, ap)}>{String(x).padStart(2, "0")}</button>)}</div>
            <div className="tp-col" role="group" aria-label="AM or PM">{(["AM", "PM"] as const).map((x) => <button key={x} type="button" className={`dp-day tp-opt${x === ap ? " dp-sel" : ""}`} aria-pressed={x === ap} onClick={() => apply(h, mm, x)}>{x}</button>)}</div>
          </div>
          <div className="dp-foot">
            {!required && <button type="button" className="dp-link" onClick={() => { setValue(""); setOpen(false); }}>Clear</button>}
            <button type="button" className="dp-link" onClick={() => setOpen(false)}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}
