import Link from "next/link";
import type { ReactNode } from "react";

// The one list table for the whole app (DC-047), shaped like the OSF admin tables: S.NO. column, avatar and name links,
// sortable headers marked with arrows (↕ unsorted, ↑ ↓ active), compact rows. Server component: sorting is a plain link, so a list can be shared.
export type Query = Record<string, string | undefined>;
export type Column<T> = { header: ReactNode; width?: string; sort?: { asc: string; desc: string }; render: (row: T, index: number) => ReactNode };

function SortLink({ label, asc, desc, base, q, current }: { label: ReactNode; asc: string; desc: string; base: string; q: Query; current: string }) {
  const next = current === asc ? desc : asc;
  const p = new URLSearchParams(Object.entries({ ...q, sort: next, page: undefined }).filter((e): e is [string, string] => !!e[1]));
  const arrow = current === asc ? "↑" : current === desc ? "↓" : "↕";
  return <Link href={`${base}?${p.toString()}`} className="dt-sort" aria-label={`Sort by ${typeof label === "string" ? label : "this column"}`}>{label} <span aria-hidden="true">{arrow}</span></Link>;
}

export function DataTable<T>({ columns, rows, getKey, startIndex = 0, caption, empty, base, q, sort, serial = true, rowClass }: {
  rowClass?: (row: T) => string | undefined;
  columns: Column<T>[]; rows: T[]; getKey: (row: T) => string | number; startIndex?: number; caption: string; empty: string; base: string; q: Query; sort?: string; serial?: boolean;
}) {
  const template = `${serial ? "52px " : ""}${columns.map((c) => c.width ?? "1fr").join(" ")}`;
  return (
    <div className="dt" role="table" aria-label={caption}>
      <div className="dt-row dt-head" role="row" style={{ gridTemplateColumns: template }}>
        {serial && <div role="columnheader">S.NO.</div>}
        {columns.map((c, i) => (
          <div role="columnheader" key={i}>{c.sort ? <SortLink label={c.header} asc={c.sort.asc} desc={c.sort.desc} base={base} q={q} current={sort ?? ""} /> : c.header}</div>
        ))}
      </div>
      {rows.length === 0 && <div className="dt-empty" role="row">{empty}</div>}
      {rows.map((r, i) => (
        <div className={`dt-row${rowClass?.(r) ? ` ${rowClass(r)}` : ""}`} role="row" key={getKey(r)} style={{ gridTemplateColumns: template }}>
          {serial && <div role="cell" className="one-muted">{startIndex + i + 1}</div>}
          {columns.map((c, j) => <div role="cell" key={j}>{c.render(r, i)}</div>)}
        </div>
      ))}
    </div>
  );
}

/** Avatar with the first letter, the name as a link (when it has a profile), and a muted line under it. */
export function PersonCell({ name, href, sub }: { name: string | null; href?: string; sub?: ReactNode }) {
  const shown = (name ?? "").trim() || "No name";
  return (
    <div className="dt-person">
      <span className="dt-avatar" aria-hidden="true">{shown[0]!.toUpperCase()}</span>
      <div>
        {href ? <Link href={href} className="dt-name">{shown}</Link> : <b>{shown}</b>}
        {sub && <div className="one-muted dt-sub">{sub}</div>}
      </div>
    </div>
  );
}
