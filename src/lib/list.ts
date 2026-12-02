// Small admin lists are filtered, sorted and paged in memory (as events and chapters are).
export type Page<T> = { data: T[]; total: number; page: number; page_size: number };
export const paginate = <T,>(rows: T[], page: number, size: number): T[] => rows.slice((page - 1) * size, page * size);
export const like = (s: string | null | undefined, q: string) => (s ?? "").toLowerCase().includes(q.toLowerCase());
export const byText = (a: string | null | undefined, b: string | null | undefined) => (a ?? "").toLowerCase().localeCompare((b ?? "").toLowerCase());
