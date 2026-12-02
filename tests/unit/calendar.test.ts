import { describe, it, expect } from "vitest";
import { formatHm, parseHm, toHm, addDaysIso, formatDisplay, monthGrid, parseIso, shiftMonth, toIso, withinLimits } from "../../src/lib/calendar";

describe("date picker calendar (DC-047)", () => {
  it("UIX04 the month grid is six Monday-first weeks that include the neighbouring days", () => {
    const g = monthGrid(2026, 12); // 1 Dec 2026 is a Tuesday
    expect(g).toHaveLength(6);
    expect(g.every((w) => w.length === 7)).toBe(true);
    expect(g[0]![0]).toEqual({ iso: "2026-11-30", day: 30, inMonth: false });
    expect(g[0]![1]).toEqual({ iso: "2026-12-01", day: 1, inMonth: true });
    expect(g[5]![6]!.iso).toBe("2027-01-10");
    // Fridays line up in the fifth column
    expect(g.map((w) => w[4]!.iso).slice(0, 3)).toEqual(["2026-12-04", "2026-12-11", "2026-12-18"]);
    expect(monthGrid(2026, 2)[0]![0]!.iso).toBe("2026-01-26"); // Feb 2026 starts on a Sunday
  });
  it("UIX05 days are parsed strictly and moved without time zone surprises", () => {
    expect(parseIso("2026-12-04")).toEqual({ y: 2026, m: 12, d: 4 });
    expect(parseIso("2026-02-30")).toBeNull();
    expect(parseIso("04/12/2026")).toBeNull();
    expect(parseIso("")).toBeNull();
    expect(toIso(2026, 12, 32)).toBe("2027-01-01");
    expect(addDaysIso("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysIso("2028-03-01", -1)).toBe("2028-02-29");
    expect(shiftMonth(2026, 12, 1)).toEqual({ y: 2027, m: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ y: 2025, m: 12 });
  });
  it("UIX06 the shown date reads like OSF's and limits are inclusive", () => {
    expect(formatDisplay("2026-11-27")).toBe("27 Nov 2026");
    expect(formatDisplay("bad")).toBe("");
    expect(withinLimits("2026-12-04", "2026-12-04", "2026-12-04")).toBe(true);
    expect(withinLimits("2026-12-03", "2026-12-04")).toBe(false);
    expect(withinLimits("2026-12-05", undefined, "2026-12-04")).toBe(false);
  });
});

describe("time picker values (DC-049)", () => {
  it("UIX07 times convert between the 24-hour value we save and the 12-hour text people read", () => {
    expect(parseHm("19:00")).toEqual({ h12: 7, mm: 0, ap: "PM" });
    expect(parseHm("00:05")).toEqual({ h12: 12, mm: 5, ap: "AM" });
    expect(parseHm("12:30")).toEqual({ h12: 12, mm: 30, ap: "PM" });
    expect(parseHm("24:00")).toBeNull();
    expect(parseHm("7pm")).toBeNull();
    expect(toHm(7, 0, "PM")).toBe("19:00");
    expect(toHm(12, 5, "AM")).toBe("00:05");
    expect(toHm(12, 30, "PM")).toBe("12:30");
    expect(formatHm("19:05")).toBe("7:05 PM");
    expect(formatHm("")).toBe("");
  });
});
