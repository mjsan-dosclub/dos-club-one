import Link from "next/link";
import { PAGE_SIZES, pageWindow, showing } from "@/lib/pagination";
import type { Query } from "./data-table";

/** "Showing 1–10 of 155", a per-page choice, numbered pages and Previous / Next (as the OSF tables). */
export function Pager({ page, base, q }: { page: { page: number; page_size: number; total: number }; base: string; q: Query }) {
  const pages = Math.max(1, Math.ceil(page.total / page.page_size));
  const cur = Math.min(page.page, pages);
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...q, ...over }).filter((e): e is [string, string] => !!e[1]));
    return `${base}?${p.toString()}`;
  };
  return (
    <nav className="pg" aria-label="Pages">
      <span className="one-sub">{showing(cur, page.page_size, page.total)}</span>
      <span className="pg-group">
        <span className="one-sub">Per page</span>
        {PAGE_SIZES.map((n) => (n === page.page_size ? <b key={n} className="pg-n pg-on" aria-current="true">{n}</b> : <Link key={n} className="pg-n" href={href({ page_size: String(n), page: undefined })}>{n}</Link>))}
      </span>
      <span className="pg-group">
        {cur > 1 ? <Link className="pg-n" href={href({ page: String(cur - 1) })}>Previous</Link> : <span className="pg-n pg-off" aria-disabled="true">Previous</span>}
        {pageWindow(cur, pages).map((n, i) => (n === "…" ? <span key={`g${i}`} className="one-muted">…</span> : n === cur ? <b key={n} className="pg-n pg-on" aria-current="page">{n}</b> : <Link key={n} className="pg-n" href={href({ page: String(n) })}>{n}</Link>))}
        {cur < pages ? <Link className="pg-n" href={href({ page: String(cur + 1) })}>Next</Link> : <span className="pg-n pg-off" aria-disabled="true">Next</span>}
      </span>
    </nav>
  );
}
