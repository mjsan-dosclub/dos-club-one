import { describe, it, expect } from "vitest";
import { addDays, canEnrol, chapterStatus, memberTermEnd, studentAccess, termEnd } from "../../src/lib/chapter";

// Dates are calendar dates (India), written as YYYY-MM-DD. Term = 52 weeks = 364 days after the start, so a chapter
// starting 1 Jan 2027 ends 31 Dec 2027 (canvas 39). Grace is 7 days after the end (SCOPE).
const college = (startsOn: string) => ({ kind: "COLLEGE" as const, startsOn, endsOn: termEnd(startsOn), seats: 75 });

describe("chapter term and status (canvas 39, 40)", () => {
  it("CH01 term end is the start date plus 52 weeks, as the canvas example shows", () => {
    expect(termEnd("2027-01-01")).toBe("2027-12-31");
    expect(termEnd("2027-01-15")).toBe("2028-01-14");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29"); // leap year
  });
  it("CH02 status by date: not started, active on the first and last day, then grace with days left, then expired", () => {
    const c = college("2027-01-01");
    expect(chapterStatus(c, "2026-12-31")).toEqual({ kind: "not_started" });
    expect(chapterStatus(c, "2027-01-01")).toEqual({ kind: "active" });
    expect(chapterStatus(c, "2027-12-31")).toEqual({ kind: "active" });
    expect(chapterStatus(c, "2028-01-01")).toEqual({ kind: "grace", daysLeft: 6 });
    expect(chapterStatus(c, "2028-01-07")).toEqual({ kind: "grace", daysLeft: 0 });
    expect(chapterStatus(c, "2028-01-08")).toEqual({ kind: "expired" });
  });
  it("CH03 the common DOS Club chapter is always on", () => {
    expect(chapterStatus({ kind: "COMMON", startsOn: "2026-01-01", endsOn: "2026-01-01", seats: null }, "2030-05-05")).toEqual({ kind: "always_on" });
  });
  it("CH04 a replacement student ends with the chapter, the term is not extended; common members get 52 weeks from joining", () => {
    expect(memberTermEnd(college("2027-01-01"), "2027-06-10")).toBe("2027-12-31");
    expect(memberTermEnd({ kind: "COMMON", startsOn: "2026-01-01", endsOn: "2026-01-01", seats: null }, "2027-06-10")).toBe("2028-06-08");
  });
});

describe("seats (canvas 20)", () => {
  it("CH05 enrolling needs a free seat", () => {
    const c = college("2027-01-01");
    expect(canEnrol(c, 74, "2027-02-01")).toEqual({ ok: true, freeSeats: 1 });
    expect(canEnrol(c, 75, "2027-02-01")).toEqual({ ok: false, reason: "no_free_seat" });
    expect(canEnrol(c, 80, "2027-02-01")).toEqual({ ok: false, reason: "no_free_seat" });
  });
  it("CH06 seats can be filled before the chapter starts, but not once it has ended (grace and expired are closed to new students)", () => {
    const c = college("2027-01-01");
    expect(canEnrol(c, 10, "2026-12-20").ok).toBe(true);
    expect(canEnrol(c, 10, "2028-01-02")).toEqual({ ok: false, reason: "chapter_ended" });
    expect(canEnrol(c, 10, "2028-03-01")).toEqual({ ok: false, reason: "chapter_ended" });
  });
  it("CH07 the common chapter has no seat limit", () => {
    expect(canEnrol({ kind: "COMMON", startsOn: "2026-01-01", endsOn: "2026-01-01", seats: null }, 5000, "2027-02-01")).toEqual({ ok: true, freeSeats: null });
  });
});

describe("suspended chapters and what a student may do (canvas 06, DC-025)", () => {
  const c = (suspended = false) => ({ ...college("2027-01-01"), suspended });
  it("CH25 a suspended college chapter shows Suspended whatever the dates say; the common chapter cannot be suspended", () => {
    expect(chapterStatus(c(true), "2027-06-01")).toEqual({ kind: "suspended" });
    expect(chapterStatus(c(true), "2026-01-01")).toEqual({ kind: "suspended" });
    expect(chapterStatus(c(false), "2027-06-01")).toEqual({ kind: "active" });
    expect(chapterStatus({ kind: "COMMON", startsOn: "2026-01-01", endsOn: "2026-01-01", seats: null, suspended: true }, "2027-06-01")).toEqual({ kind: "always_on" });
  });
  it("CH26 nobody can be added to a suspended chapter", () => {
    expect(canEnrol(c(true), 1, "2027-06-01")).toEqual({ ok: false, reason: "chapter_suspended" });
  });
  it("CH27 a student may use the app while active and in grace; before the start, after the grace and while suspended they are blocked with the reason and date", () => {
    expect(studentAccess(c(), "2027-06-01")).toEqual({ ok: true });
    expect(studentAccess(c(), "2028-01-03")).toEqual({ ok: true, grace: { daysLeft: 4 } });
    expect(studentAccess(c(), "2026-12-20")).toEqual({ ok: false, reason: "not_started", on: "2027-01-01" });
    expect(studentAccess(c(), "2028-02-01")).toEqual({ ok: false, reason: "expired", on: "2027-12-31" });
    expect(studentAccess(c(true), "2027-06-01")).toEqual({ ok: false, reason: "suspended" });
    expect(studentAccess({ kind: "COMMON", startsOn: "2026-01-01", endsOn: "2026-01-01", seats: null }, "2030-01-01")).toEqual({ ok: true });
  });
  it("CH28 allow access for a limited time (board 98): after the grace, access continues until the chosen day, then stops by itself; suspended still wins", () => {
    const c = (accessUntil: string | null, suspended = false) => ({ ...college("2027-01-01"), accessUntil, suspended });
    expect(chapterStatus(c("2028-01-15"), "2027-12-31")).toEqual({ kind: "active" });
    expect(chapterStatus(c("2028-01-15"), "2028-01-03")).toEqual({ kind: "grace", daysLeft: 4 });
    expect(chapterStatus(c("2028-01-15"), "2028-01-08")).toEqual({ kind: "exception", until: "2028-01-15" });
    expect(chapterStatus(c("2028-01-15"), "2028-01-15")).toEqual({ kind: "exception", until: "2028-01-15" });
    expect(chapterStatus(c("2028-01-15"), "2028-01-16")).toEqual({ kind: "expired" });
    expect(studentAccess(c("2028-01-15"), "2028-01-10")).toEqual({ ok: true });
    expect(studentAccess(c("2028-01-15"), "2028-01-16")).toEqual({ ok: false, reason: "expired", on: "2027-12-31" });
    expect(chapterStatus(c("2028-01-15", true), "2028-01-10")).toEqual({ kind: "suspended" });
    expect(chapterStatus(c(null), "2028-01-10")).toEqual({ kind: "expired" });
  });
});
