import { describe, it, expect } from "vitest";
import { pageWindow, showing } from "../../src/lib/pagination";

describe("pager (DC-047)", () => {
  it("UIX01 page numbers show first, last, the current page and its neighbours, with gaps marked", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(2, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageWindow(1, 16)).toEqual([1, 2, "…", 16]);
    expect(pageWindow(8, 16)).toEqual([1, "…", 7, 8, 9, "…", 16]);
    expect(pageWindow(16, 16)).toEqual([1, "…", 15, 16]);
    expect(pageWindow(3, 16)).toEqual([1, 2, 3, 4, "…", 16]);
  });
  it("UIX02 the count line reads like OSF's", () => {
    expect(showing(1, 10, 155)).toBe("Showing 1–10 of 155");
    expect(showing(16, 10, 155)).toBe("Showing 151–155 of 155");
    expect(showing(1, 10, 0)).toBe("Showing 0 of 0");
  });
});

import { filterChapters } from "../../src/lib/chapter-list";
describe("chapter list filters (DC-047)", () => {
  const rows = [
    { name: "Beta College", kind: "COLLEGE" as const, status: { kind: "active" }, adminName: "Meena", adminEmail: "m@example.test", seats: 50, startsOn: "2027-02-01" },
    { name: "Alpha College", kind: "COLLEGE" as const, status: { kind: "grace" }, adminName: "Ravi", adminEmail: "r@example.test", seats: 75, startsOn: "2027-01-01" },
    { name: "DOS Club (common)", kind: "COMMON" as const, status: { kind: "always_on" }, adminName: null, adminEmail: null, seats: null, startsOn: "2026-01-01" },
  ];
  it("UIX03 search finds by chapter or admin, status filters, sorting works, and the common chapter stays last", () => {
    expect(filterChapters(rows, {}).map((r) => r.name)).toEqual(["Beta College", "Alpha College", "DOS Club (common)"]);
    expect(filterChapters(rows, { sort: "name" }).map((r) => r.name)).toEqual(["Alpha College", "Beta College", "DOS Club (common)"]);
    expect(filterChapters(rows, { sort: "seats_desc" }).map((r) => r.name)).toEqual(["Alpha College", "Beta College", "DOS Club (common)"]);
    expect(filterChapters(rows, { search: "ravi" }).map((r) => r.name)).toEqual(["Alpha College"]);
    expect(filterChapters(rows, { status: "active" }).map((r) => r.name)).toEqual(["Beta College"]);
    expect(filterChapters(rows, { status: "always_on" }).map((r) => r.name)).toEqual(["DOS Club (common)"]);
  });
});
