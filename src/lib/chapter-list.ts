export type ChapterListItem = { name: string; kind: "COLLEGE" | "COMMON"; status: { kind: string }; adminName: string | null; adminEmail: string | null; seats: number | null; startsOn: string };
export type ChapterListQuery = { search?: string; status?: string; sort?: string };

/** Search by chapter or admin, filter by status, sort. The common DOS Club chapter always stays last (canvas 39). */
export function filterChapters<T extends ChapterListItem>(rows: T[], q: ChapterListQuery): T[] {
  const s = (q.search ?? "").trim().toLowerCase();
  const out = rows.filter((r) => (!s || `${r.name} ${r.adminName ?? ""} ${r.adminEmail ?? ""}`.toLowerCase().includes(s)) && (!q.status || r.status.kind === q.status));
  const cmp: Record<string, (a: T, b: T) => number> = {
    name: (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()), name_desc: (a, b) => b.name.toLowerCase().localeCompare(a.name.toLowerCase()),
    start_asc: (a, b) => a.startsOn.localeCompare(b.startsOn), start_desc: (a, b) => b.startsOn.localeCompare(a.startsOn),
    seats_asc: (a, b) => (a.seats ?? 0) - (b.seats ?? 0), seats_desc: (a, b) => (b.seats ?? 0) - (a.seats ?? 0),
  };
  const f = cmp[q.sort ?? ""];
  const colleges = out.filter((r) => r.kind === "COLLEGE");
  const common = out.filter((r) => r.kind === "COMMON");
  return [...(f ? [...colleges].sort(f) : colleges), ...common];
}
