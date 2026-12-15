import { describe, it, expect } from "vitest";
import { fridayStats, isQualified, levelOf, xpFromQualified, type Opportunity } from "@/lib/friday-progress";

const S = 3600;
const day = (n: number) => `2026-${String(Math.floor((n - 1) / 4) + 8).padStart(2, "0")}-${String(((n - 1) % 4) * 7 + 1).padStart(2, "0")}`;
const opp = (n: number, kind: "q" | "p" | "m" | "u", seconds?: number): Opportunity => {
  const secs = seconds ?? (kind === "q" ? S : kind === "p" ? 1800 : 0);
  return { episodeId: n, date: day(n), held: kind !== "u", seconds: secs, scheduledSeconds: S, attended: kind === "q" || kind === "p", qualified: kind === "q" };
};

describe("52 Fridays numbers (DC-254)", () => {
  it("FRD-01 the certificate rule decides: 40:00 qualifies, 39:59 does not, a revoked certificate does not", () => {
    expect(isQualified(2399, false)).toBe(false);
    expect(isQualified(2400, false)).toBe(true);
    expect(isQualified(3600, true)).toBe(false);
  });

  it("FRD-02 nothing held yet gives no rates (null, never 0), no streak and no engagement", () => {
    const r = fridayStats([opp(1, "u"), opp(2, "u")]);
    expect(r).toMatchObject({ held: 0, attended: 0, qualified: 0, attendancePct: null, qualifiedPct: null, avgDurationPct: null, currentStreak: 0, longestStreak: 0 });
    expect(r.engagement).toEqual({ score: null, provisional: false, sessions: 0 });
    expect(fridayStats([]).held).toBe(0);
  });

  it("FRD-03 20 held: 16 qualified, 2 partial, 2 missed gives 90% attended, 80% qualified, streak 3, longest 4", () => {
    const missed = [5, 12], partial = [9, 17];
    const all = Array.from({ length: 20 }, (_, i) => i + 1).map((n) => opp(n, missed.includes(n) ? "m" : partial.includes(n) ? "p" : "q"));
    const r = fridayStats(all);
    expect(r).toMatchObject({ held: 20, attended: 18, qualified: 16, attendancePct: 90, qualifiedPct: 80, currentStreak: 3, longestStreak: 4 });
  });

  it("FRD-04 upcoming Fridays never count as missed and never break a streak; a held miss does", () => {
    const r = fridayStats([opp(1, "q"), opp(2, "q"), opp(3, "u"), opp(4, "u")]);
    expect(r).toMatchObject({ held: 2, currentStreak: 2, longestStreak: 2, qualifiedPct: 100 });
    expect(fridayStats([opp(1, "q"), opp(2, "m"), opp(3, "q")])).toMatchObject({ currentStreak: 1, longestStreak: 1 });
  });

  it("FRD-05 engagement is 100 x (0.6 qualified + 0.2 attended + 0.2 duration) over the last 12 held, provisional under 4", () => {
    expect(fridayStats([opp(1, "q"), opp(2, "q"), opp(3, "q"), opp(4, "q")]).engagement).toEqual({ score: 100, provisional: false, sessions: 4 });
    expect(fridayStats([opp(1, "q"), opp(2, "q"), opp(3, "q")]).engagement).toMatchObject({ score: 100, provisional: true });
    const mixed = fridayStats([opp(1, "q"), opp(2, "q"), opp(3, "p"), opp(4, "m")]).engagement; // Q .5, A .75, D .625
    expect(mixed.score).toBeCloseTo(57.5, 10);
    const long = Array.from({ length: 14 }, (_, i) => opp(i + 1, i < 2 ? "m" : "q")); // the two old misses fall outside the window
    expect(fridayStats(long).engagement).toEqual({ score: 100, provisional: false, sessions: 12 });
  });

  it("FRD-06 time beyond the session length is capped, and the average counts attended sessions only", () => {
    const r = fridayStats([opp(1, "q", 4000), opp(2, "p"), opp(3, "m")]);
    expect(r.avgDurationPct).toBeCloseTo(75, 10); // (1 + 0.5) / 2 attended
  });

  it("FRD-07 the result does not depend on the order the sessions arrive in", () => {
    const list = [opp(3, "q"), opp(1, "q"), opp(2, "m"), opp(4, "q")];
    expect(fridayStats(list)).toEqual(fridayStats([...list].reverse()));
    expect(fridayStats(list)).toMatchObject({ currentStreak: 2, longestStreak: 2 });
  });

  it("FRD-08 XP is 50 per qualified Friday and the level is 1 + XP / 500, with the next step shown", () => {
    expect(xpFromQualified(16)).toBe(800);
    expect(levelOf(2450)).toEqual({ xp: 2450, level: 5, nextThreshold: 2500, xpToNext: 50, progressPct: 90 });
    expect(levelOf(0)).toMatchObject({ level: 1, nextThreshold: 500, xpToNext: 500, progressPct: 0 });
    expect(levelOf(499).level).toBe(1);
    expect(levelOf(500).level).toBe(2);
    expect(levelOf(-30)).toMatchObject({ xp: 0, level: 1 });
  });
});
