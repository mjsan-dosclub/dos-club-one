import { describe, it, expect } from "vitest";
import { attendanceStatus, attendanceCsvRows, CERTIFICATE_MINUTES, combinedSeconds, matchParticipant, normalizeParticipant, PARTIAL_MINUTES } from "../../src/lib/event-attendance";
import { csvCell, toCsv } from "../../src/lib/csv-export";

describe("attendance status (SCOPE, DC-046)", () => {
  const st = (o: Partial<Parameters<typeof attendanceStatus>[0]>) => attendanceStatus({ sessionCount: 1, seconds: 0, thresholdMinutes: 30, reportComplete: true, ...o });
  it("ATD01 Present from the minimum minutes, Partial 10 to 29, Absent under 10; an adjustment wins", () => {
    expect(st({ seconds: 30 * 60 })).toBe("present");
    expect(st({ seconds: 29 * 60 + 59 })).toBe("partial");
    expect(st({ seconds: 10 * 60 })).toBe("partial");
    expect(st({ seconds: 10 * 60 - 1 })).toBe("absent");
    expect(st({ seconds: 5 * 60, overrideStatus: "present" })).toBe("present");
    expect(st({ seconds: 3000, thresholdMinutes: 60 })).toBe("partial"); // per-episode minimum
    expect(PARTIAL_MINUTES).toBe(10);
    expect(CERTIFICATE_MINUTES).toBe(40);
  });
  it("ATD02 no join evidence is Absent only once a complete report is in, otherwise Not synced", () => {
    expect(st({ sessionCount: 0, reportComplete: true })).toBe("absent");
    expect(st({ sessionCount: 0, reportComplete: false })).toBe("not_synced");
    expect(st({ sessionCount: 1, seconds: 100, reportComplete: false })).toBe("absent"); // evidence under 10 minutes
  });
});

describe("joined time and matching (OSF)", () => {
  const at = (h: number, m: number) => `2026-11-27T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00.000Z`;
  it("ATD03 overlapping joins count once; gaps are not counted; rows without times add their duration once", () => {
    expect(combinedSeconds([{ id: "a", join_time: at(13, 30), leave_time: at(13, 50) }, { id: "b", join_time: at(13, 40), leave_time: at(14, 0) }])).toBe(30 * 60);
    expect(combinedSeconds([{ id: "a", join_time: at(13, 30), leave_time: at(13, 40) }, { id: "b", join_time: at(13, 50), leave_time: at(14, 0) }])).toBe(20 * 60);
    expect(combinedSeconds([{ id: "a", duration_seconds: 600 }, { id: "a", duration_seconds: 600 }, { id: "c", duration_seconds: 300 }])).toBe(900);
    expect(combinedSeconds([{ id: "a", join_time: at(13, 30), leave_time: at(14, 0), duplicate_of: "x" }])).toBe(0);
  });
  it("ATD04 matching uses the registrant ID, else a single email match; an unknown ID is never guessed", () => {
    const regs = [{ registration_id: 1, email: "a@example.test", registrant_id: "R1" }, { registration_id: 2, email: "b@example.test", registrant_id: null }, { registration_id: 3, email: "dup@example.test", registrant_id: null }, { registration_id: 4, email: "DUP@example.test", registrant_id: null }];
    expect(matchParticipant({ registrant_id: "R1", email: "" }, regs)).toEqual({ registration_id: 1, match_method: "registrant_id" });
    expect(matchParticipant({ registrant_id: "ZZ", email: "b@example.test" }, regs)).toEqual({ registration_id: null, match_method: "unmatched" });
    expect(matchParticipant({ registrant_id: "", email: "b@example.test" }, regs)).toEqual({ registration_id: 2, match_method: "email" });
    expect(matchParticipant({ registrant_id: "", email: "dup@example.test" }, regs)).toEqual({ registration_id: null, match_method: "unmatched" });
  });
  it("ATD05 participants are checked: bad durations and times are refused, joins give the duration", () => {
    expect(() => normalizeParticipant({ duration_seconds: -1 })).toThrow();
    expect(() => normalizeParticipant({ join_time: at(14, 0), leave_time: at(13, 0) })).toThrow();
    expect(normalizeParticipant({ user_email: " A@Example.test ", join_time: at(13, 0), leave_time: at(13, 45) })).toMatchObject({ email: "a@example.test", duration_seconds: 45 * 60 });
  });
  it("ATD06 an attendance CSV needs an identity column and a duration or join and leave times; Zoom portal minutes become seconds", () => {
    expect(() => attendanceCsvRows("Name,Duration (minutes)\nA,40")).toThrow(/Email/);
    expect(() => attendanceCsvRows("Email,Name\na@example.test,A")).toThrow(/Duration/);
    expect(attendanceCsvRows("Name,User Email,Duration (Minutes)\nAsha,asha@example.test,41")[0]).toMatchObject({ email: "asha@example.test", duration_seconds: 41 * 60 });
    expect(() => attendanceCsvRows("Email,Join Time,Leave Time\na@example.test,2026-11-27 19:00,2026-11-27 19:40")).toThrow(/ISO/);
  });
});

describe("CSV download", () => {
  it("ATD07 cells starting with = + - @ are neutralised and quotes are handled", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("-2")).toBe("'-2");
    expect(csvCell("@a")).toBe("'@a");
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(42)).toBe("42");
    expect(toCsv(["A", "B"], [["x", "=1"], ["y", "z"]])).toBe("A,B\r\nx,'=1\r\ny,z\r\n");
  });
});
