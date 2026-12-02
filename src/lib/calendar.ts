// Calendar helpers for the date picker. Everything works on plain "YYYY-MM-DD" days and UTC, so the time zone of the browser never shifts a date.
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;
export const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const; // Monday first

export type Ymd = { y: number; m: number; d: number };

export function parseIso(s: string | null | undefined): Ymd | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? ""));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? { y, m: mo, d } : null;
}

export const toIso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);

export function addDaysIso(iso: string, n: number): string {
  const p = parseIso(iso)!;
  return toIso(p.y, p.m, p.d + n);
}

export function shiftMonth(y: number, m: number, delta: number): { y: number; m: number } {
  const t = new Date(Date.UTC(y, m - 1 + delta, 1));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1 };
}

export type Cell = { iso: string; day: number; inMonth: boolean };

/** Six weeks of seven days (Monday first) for the month, including the days of the neighbouring months that fill the first and last rows. */
export function monthGrid(y: number, m: number): Cell[][] {
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7; // Monday = 0
  const weeks: Cell[][] = [];
  for (let w = 0; w < 6; w++) {
    const row: Cell[] = [];
    for (let i = 0; i < 7; i++) {
      const t = new Date(Date.UTC(y, m - 1, 1 - lead + w * 7 + i));
      row.push({ iso: t.toISOString().slice(0, 10), day: t.getUTCDate(), inMonth: t.getUTCMonth() === m - 1 });
    }
    weeks.push(row);
  }
  return weeks;
}

/** "27 Nov 2026" */
export function formatDisplay(iso: string): string {
  const p = parseIso(iso);
  return p ? `${p.d} ${MONTHS[p.m - 1]!.slice(0, 3)} ${p.y}` : "";
}

/** True when the day is inside the optional limits (inclusive). */
export const withinLimits = (iso: string, min?: string, max?: string) => (!min || iso >= min) && (!max || iso <= max);
