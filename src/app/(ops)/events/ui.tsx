import type { ReactNode } from "react";
import { formatDay } from "@/lib/format-time";
import type { EventRow } from "@/server/events";

export { FilterBar, type FilterField } from "@/components/admin/filters";
export { Pager } from "@/components/admin/pager";
export type { Query } from "@/components/admin/data-table";
import type { Query } from "@/components/admin/data-table";

export const dayText = (iso: string) => (iso ? `${formatDay(new Date(`${iso}T00:00:00Z`))} ${new Date(`${iso}T00:00:00Z`).getUTCFullYear()}` : "No date");

export function EventBadges({ e }: { e: EventRow }) {
  return (
    <>
      {e.is_test && <span className="one-badge">Test</span>}{" "}
      {e.is_silent && <span className="one-badge">Silent</span>}{" "}
      {e.archived_at && <span className="one-badge">Archived</span>}{" "}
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
