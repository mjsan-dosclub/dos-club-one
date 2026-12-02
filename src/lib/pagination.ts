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
