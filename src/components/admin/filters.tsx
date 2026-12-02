import Link from "next/link";
import type { Query } from "./data-table";
import { DatePicker } from "./date-picker";

// Minimal filters (DC-047): one search box with Apply and Reset; every other filter sits behind a "More filters" toggle that opens by itself when one is in use.
// The filtered list can always be downloaded: pass exportHref and it keeps the current filters.
export type FilterField = { key: string; label: string; placeholder?: string; type?: "date"; options?: [string, string][] };

export function FilterBar({ fields, q, action, hidden = {}, exportHref }: { fields: FilterField[]; q: Query; action: string; hidden?: Query; exportHref?: string }) {
  const search = fields.find((f) => f.key === "search");
  const more = fields.filter((f) => f !== search);
  const active = more.some((f) => !!q[f.key]);
  const known = new Set(fields.map((f) => f.key).concat(["page"]));
  const keep = Object.entries({ ...hidden, ...Object.fromEntries(Object.entries(q).filter(([k]) => !known.has(k))) }).filter((e): e is [string, string] => !!e[1]);
  return (
    <form method="get" action={action} className="fl" aria-label="Filters">
      {keep.map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="fl-main">
        {search && (
          <div className="fl-search">
            <label htmlFor="f-search" className="sr-only">{search.label}</label>
            <input id="f-search" name="search" className="one-input" placeholder={search.placeholder ?? search.label} defaultValue={q.search ?? ""} />
          </div>
        )}
        <button className="one-btn" type="submit">Apply filters</button>
        <Link className="one-btn one-btn-ghost" href={action}>Reset filters</Link>
        {exportHref && <a className="one-btn one-btn-ghost" href={exportHref}>Download CSV</a>}
      </div>
      {more.length > 0 && (
        <details className="fl-more" open={active}>
          <summary>More filters{active ? " (in use)" : ""}</summary>
          <div className="fl-grid">
            {more.map((f) => (
              <div className="one-field" key={f.key}>
                <label htmlFor={`f-${f.key}`}>{f.label}</label>
                {f.type === "date" ? (
                  <DatePicker id={`f-${f.key}`} name={f.key} defaultValue={q[f.key] ?? ""} placeholder="Any date" />
                ) : f.options ? (
                  <select id={`f-${f.key}`} name={f.key} className="one-input" defaultValue={q[f.key] ?? ""}>{f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                ) : (
                  <input id={`f-${f.key}`} name={f.key} type={f.type ?? "text"} className="one-input" placeholder={f.placeholder} defaultValue={q[f.key] ?? ""} />
                )}
              </div>
            ))}
          </div>
        </details>
      )}
    </form>
  );
}
