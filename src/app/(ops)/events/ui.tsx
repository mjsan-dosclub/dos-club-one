import Link from "next/link";
import type { ReactNode } from "react";
import { formatDay } from "@/lib/format-time";
import type { EventRow, Page } from "@/server/events";

export type Query = Record<string, string | undefined>;
export type FilterField = { key: string; label: string; placeholder?: string; type?: "date"; options?: [string, string][] };

export const dayText = (iso: string) => (iso ? `${formatDay(new Date(`${iso}T00:00:00Z`))} ${new Date(`${iso}T00:00:00Z`).getUTCFullYear()}` : "No date");

/** Plain GET form: filters live in the address, so a list can be shared and refreshed. */
export function FilterBar({ fields, q, action, hidden = {} }: { fields: FilterField[]; q: Query; action: string; hidden?: Query }) {
  return (
    <form method="get" action={action} className="one-card ev-filters" aria-label="Filters">
      {Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      {fields.map((f) => (
        <div className="one-field" key={f.key}>
          <label htmlFor={`f-${f.key}`}>{f.label}</label>
          {f.options ? (
            <select id={`f-${f.key}`} name={f.key} className="one-input" defaultValue={q[f.key] ?? ""}>
              {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          ) : (
            <input id={`f-${f.key}`} name={f.key} type={f.type ?? "text"} className="one-input" placeholder={f.placeholder} defaultValue={q[f.key] ?? ""} />
          )}
        </div>
      ))}
      <div className="one-actions" style={{ marginTop: 0 }}>
        <button className="one-btn" type="submit">Apply filters</button>
        <Link className="one-btn one-btn-ghost" href={action}>Clear</Link>
      </div>
    </form>
  );
}

export function Pager({ page, base, q }: { page: Pick<Page<unknown>, "page" | "page_size" | "total">; base: string; q: Query }) {
  const pages = Math.max(1, Math.ceil(page.total / page.page_size));
  const href = (n: number) => {
    const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]);
    p.set("page", String(n));
    return `${base}?${p.toString()}`;
  };
  return (
    <nav className="ev-pager" aria-label="Pages">
      <span className="one-sub">{page.total} {page.total === 1 ? "record" : "records"} · page {Math.min(page.page, pages)} of {pages}</span>
      <span className="one-actions" style={{ marginTop: 0 }}>
        {page.page > 1 ? <Link className="one-btn one-btn-ghost" href={href(page.page - 1)}>Previous</Link> : <span className="one-btn one-btn-ghost" aria-disabled="true">Previous</span>}
        {page.page < pages ? <Link className="one-btn one-btn-ghost" href={href(page.page + 1)}>Next</Link> : <span className="one-btn one-btn-ghost" aria-disabled="true">Next</span>}
      </span>
    </nav>
  );
}

export function EventBadges({ e }: { e: EventRow }) {
  return (
    <>
      {e.is_test && <span className="one-badge">Test</span>}{" "}
      {e.is_silent && <span className="one-badge">Silent</span>}{" "}
      {e.archived_at && <span className="one-badge">Archived</span>}{" "}
      {!e.archived_at && !e.is_registration_open && <span className="one-badge">Registration closed</span>}
    </>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="ops-pagehead">
      <div>
        <h1>{title}</h1>
        {sub && <div className="one-sub" style={{ marginTop: 4 }}>{sub}</div>}
      </div>
      {children && <div className="one-actions" style={{ marginTop: 0 }}>{children}</div>}
    </div>
  );
}

export function parseQuery(sp: Record<string, string | string[] | undefined>): Query {
  const q: Query = {};
  for (const [k, v] of Object.entries(sp)) { const s = Array.isArray(v) ? v[0] : v; if (s) q[k] = s; }
  return q;
}
