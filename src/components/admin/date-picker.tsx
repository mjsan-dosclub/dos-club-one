"use client";
import { useEffect, useRef, useState } from "react";
import { addDaysIso, formatDisplay, MONTHS, monthGrid, parseIso, shiftMonth, toIso, WEEKDAYS, withinLimits } from "@/lib/calendar";
import { todayInIndia } from "@/lib/chapter";

// Our own date picker (DC-047): a quiet field that opens a small calendar, instead of the browser's default one.
// It submits the day as YYYY-MM-DD in a hidden input of the same name, so GET filters and server actions work as before.
// Keyboard: arrow keys move by a day or a week, PageUp and PageDown change the month, Enter picks, Escape closes.
export function DatePicker({ id, name, defaultValue = "", placeholder = "Select a date", min, max, required, invalid, describedBy, readOnly }: {
  id: string; name: string; defaultValue?: string; placeholder?: string; min?: string; max?: string; required?: boolean; invalid?: boolean; describedBy?: string; readOnly?: boolean;
}) {
  const start = parseIso(defaultValue);
  const today = todayInIndia();
  const [value, setValue] = useState(start ? defaultValue : "");
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => { const p = parseIso(defaultValue) ?? parseIso(today)!; return { y: p.y, m: p.m }; });
  const [focus, setFocus] = useState(start ? defaultValue : today);
  const box = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);

  // Keep keyboard focus on the focused day while the calendar is open.
  useEffect(() => {
    if (open) gridRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${focus}"]`)?.focus();
  }, [open, focus, view]);

  const openIt = () => {
    const p = parseIso(value) ?? parseIso(today)!;
    setView({ y: p.y, m: p.m });
    setFocus(value || today);
    setOpen(true);
  };
  const pick = (iso: string) => { if (withinLimits(iso, min, max)) { setValue(iso); setOpen(false); } };
  const goto = (iso: string) => { const p = parseIso(iso)!; setFocus(iso); setView({ y: p.y, m: p.m }); };

  function key(e: React.KeyboardEvent) {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); return; }
    if (e.key in step) { e.preventDefault(); goto(addDaysIso(focus, step[e.key]!)); return; }
    if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      const p = parseIso(focus)!; const n = shiftMonth(p.y, p.m, e.key === "PageUp" ? -1 : 1);
      goto(toIso(n.y, n.m, Math.min(p.d, new Date(Date.UTC(n.y, n.m, 0)).getUTCDate())));
    }
  }

  const weeks = monthGrid(view.y, view.m);
  const years = Array.from({ length: 15 }, (_, i) => view.y - 7 + i);
  return (
    <div className="dp" ref={box}>
      <input type="hidden" name={name} value={value} />
      <div className="dp-field">
        <button id={id} type="button" className={`one-input dp-btn${value ? "" : " dp-empty"}`} aria-haspopup="dialog" aria-expanded={open} data-invalid={invalid || undefined} aria-describedby={describedBy} disabled={readOnly} onClick={() => (open ? setOpen(false) : openIt())}>
          <span>{value ? formatDisplay(value) : placeholder}</span>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="2" /><path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" /></svg>
        </button>
        {value && !required && !readOnly && <button type="button" className="dp-clear" aria-label="Clear date" onClick={() => setValue("")}>×</button>}
      </div>
      {open && (
        <div className="dp-pop" role="dialog" aria-label="Choose a date" onKeyDown={key}>
          <div className="dp-head">
            <button type="button" className="dp-nav" aria-label="Previous month" onClick={() => setView(shiftMonth(view.y, view.m, -1))}>‹</button>
            <select aria-label="Month" value={view.m} onChange={(e) => setView({ y: view.y, m: Number(e.target.value) })}>{MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
            <select aria-label="Year" value={view.y} onChange={(e) => setView({ y: Number(e.target.value), m: view.m })}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
            <button type="button" className="dp-nav" aria-label="Next month" onClick={() => setView(shiftMonth(view.y, view.m, 1))}>›</button>
          </div>
          <div className="dp-grid" role="group" aria-label="Days" ref={gridRef}>
            {WEEKDAYS.map((w) => <span key={w} className="dp-dow" aria-hidden="true">{w}</span>)}
            {weeks.flat().map((c) => {
              const off = !withinLimits(c.iso, min, max);
              return (
                <button key={c.iso} type="button" data-iso={c.iso} tabIndex={c.iso === focus ? 0 : -1} disabled={off}
                  className={`dp-day${c.inMonth ? "" : " dp-out"}${c.iso === value ? " dp-sel" : ""}${c.iso === today ? " dp-today" : ""}`}
                  aria-label={formatDisplay(c.iso)} aria-pressed={c.iso === value} onClick={() => pick(c.iso)}>{c.day}</button>
              );
            })}
          </div>
          <div className="dp-foot">
            <button type="button" className="dp-link" disabled={!withinLimits(today, min, max)} onClick={() => pick(today)}>Today</button>
            {!required && <button type="button" className="dp-link" onClick={() => { setValue(""); setOpen(false); }}>Clear</button>}
          </div>
        </div>
      )}
    </div>
  );
}
