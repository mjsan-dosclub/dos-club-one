import { describe, it, expect } from "vitest";
import { chapterWeek, certificateColumn, JOIN_OPENS_MINUTES_BEFORE, joinOpensAt, joinState } from "../../src/lib/student-sessions";

const ev = { event_date: "2026-12-04", event_time: "7:00 PM - 8:00 PM" };
const at = (hhmm: string) => Date.parse(`2026-12-04T${hhmm}:00+05:30`);

describe("join window (DC-053 B)", () => {
  it("SS01 Join opens exactly 15 minutes before the start and closes at the end", () => {
    expect(JOIN_OPENS_MINUTES_BEFORE).toBe(15);
    expect(joinOpensAt(ev)).toBe(at("18:45"));
    expect(joinState(ev, at("18:44") + 59_000)).toBe("before");
    expect(joinState(ev, at("18:45"))).toBe("open");
    expect(joinState(ev, at("19:59"))).toBe("open");
    expect(joinState(ev, at("20:00"))).toBe("over");
  });
  it("SS02 an event with no valid time never opens", () => {
    expect(joinState({ event_date: "2026-12-04", event_time: null }, at("19:00"))).toBe("over");
  });
});

describe("certificate column (canvas 09)", () => {
  const col = (o: Partial<Parameters<typeof certificateColumn>[0]>) => certificateColumn({ upcoming: false, status: "present", seconds: 40 * 60, reportComplete: true, ...o });
  it("SS03 40:00 earns it, 39:59 does not", () => {
    expect(col({ seconds: 40 * 60 })).toBe("eligible");
    expect(col({ seconds: 40 * 60 - 1, status: "present" })).toBe("none_under_40");
  });
  it("SS04 the other states", () => {
    expect(col({ upcoming: true })).toBe("dash");
    expect(col({ status: "not_synced", seconds: 0 })).toBe("waiting");
    expect(col({ status: "partial", seconds: 22 * 60 })).toBe("needs_40");
    expect(col({ status: "absent", seconds: 0 })).toBe("needs_40");
  });
});

describe("chapter week", () => {
  it("SS05 week 1 on the start day, +1 every 7 days, never above 52", () => {
    const start = "2026-11-01";
    const d = (s: string) => Date.parse(`${s}T12:00:00+05:30`);
    expect(chapterWeek(start, d("2026-11-01"))).toBe(1);
    expect(chapterWeek(start, d("2026-11-07"))).toBe(1);
    expect(chapterWeek(start, d("2026-11-08"))).toBe(2);
    expect(chapterWeek(start, d("2028-01-01"))).toBe(52);
    expect(chapterWeek(start, d("2026-10-01"))).toBe(1);
  });
});
