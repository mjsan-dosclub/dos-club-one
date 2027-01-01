/** Numbered page list for the pager: always the first and last page, the current page and its neighbours, "…" for gaps. */
export function pageWindow(page: number, pages: number): (number | "…")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const keep = new Set([1, pages, page - 1, page, page + 1]);
  const nums = [...keep].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1]! > 1) out.push("…");
    out.push(n);
  });
  return out;
}

export const PAGE_SIZES = [10, 25, 50] as const;

/** "Showing 1–10 of 155"; "Showing 0 of 0" when empty. */
export function showing(page: number, size: number, total: number): string {
  if (total === 0) return "Showing 0 of 0";
  const from = (page - 1) * size + 1;
  return `Showing ${from}–${Math.min(total, page * size)} of ${total}`;
}

/** One page of a list already in memory, from the ?page= and ?page_size= of the address (DC-380). Bad values fall back to page 1 of 10. */
export function pageOf<T>(all: T[], q: Record<string, string | string[] | undefined>): { rows: T[]; page: number; page_size: number; total: number; start: number } {
  const size = PAGE_SIZES.find((n) => String(n) === q.page_size) ?? PAGE_SIZES[0];
  const pages = Math.max(1, Math.ceil(all.length / size));
  const asked = typeof q.page === "string" && /^[1-9]\d{0,8}$/.test(q.page) ? Number(q.page) : 1;
  const page = Math.min(asked, pages);
  const start = (page - 1) * size;
  return { rows: all.slice(start, start + size), page, page_size: size, total: all.length, start };
}
