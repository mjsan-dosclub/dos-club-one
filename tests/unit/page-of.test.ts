import { describe, expect, it } from "vitest";
import { pageOf } from "@/lib/pagination";

// DC-380: the certificate lists are paged like the other admin tables.
const rows = Array.from({ length: 83 }, (_, i) => i + 1);

describe("pageOf", () => {
  it("shows the first 10 by default", () => {
    const p = pageOf(rows, {});
    expect(p).toMatchObject({ page: 1, page_size: 10, total: 83, start: 0 });
    expect(p.rows).toEqual(rows.slice(0, 10));
  });
  it("follows page and page_size, with the last page part full", () => {
    expect(pageOf(rows, { page: "4", page_size: "25" })).toMatchObject({ page: 4, page_size: 25, start: 75, rows: rows.slice(75) });
  });
  it("ignores a size that is not offered and a bad page", () => {
    for (const q of [{ page: "0", page_size: "1000" }, { page: "-2" }, { page: "abc", page_size: "x" }, { page: ["2", "3"] }]) {
      expect(pageOf(rows, q)).toMatchObject({ page: 1, page_size: 10 });
    }
  });
  it("keeps a page past the end on the last page", () => {
    expect(pageOf(rows, { page: "99", page_size: "50" })).toMatchObject({ page: 2, start: 50 });
  });
  it("handles an empty list", () => {
    expect(pageOf([], { page: "3" })).toMatchObject({ page: 1, total: 0, start: 0, rows: [] });
  });
});
