import { describe, it, expect } from "vitest";
import { eventEnd, eventPolicy, eventStart, parseMeetingId, registrationClosesAt, registrationIsOpen, validSchedule } from "../../src/lib/events/time";

const fri = { event_date: "2026-12-04", event_time: "7:00 PM - 8:00 PM" };
const at = (iso: string) => Date.parse(iso);

describe("event time rules (ported from OSF)", () => {
  it("EVT01 times are read as India time", () => {
    expect(eventStart(fri)).toBe(at("2026-12-04T19:00:00+05:30"));
    expect(eventEnd(fri)).toBe(at("2026-12-04T20:00:00+05:30"));
    expect(eventStart({ event_date: "2026-12-04", event_time: "19:00 – 20:30" })).toBe(at("2026-12-04T19:00:00+05:30"));
  });
  it("EVT02 a schedule needs a real day and a same-day range that ends after it starts", () => {
    expect(validSchedule(fri)).toBe(true);
    expect(validSchedule({ event_date: "2026-12-04", event_time: "8:00 PM - 7:00 PM" })).toBe(false);
    expect(validSchedule({ event_date: "2026-12-04", event_time: "7:00 PM" })).toBe(false);
    expect(validSchedule({ event_date: "2026-02-30", event_time: "7:00 PM - 8:00 PM" })).toBe(false);
    expect(validSchedule({ event_date: "2026-12-04", event_time: "25:00 - 26:00" })).toBe(false);
    expect(validSchedule({ event_date: "2026-12-04", event_time: null })).toBe(false);
  });
  it("EVT03 registration closes 30 minutes after the start and respects the admin switch", () => {
    expect(registrationClosesAt(fri)).toBe(at("2026-12-04T19:30:00+05:30"));
    expect(registrationIsOpen(fri, at("2026-12-04T19:29:00+05:30"))).toBe(true);
    expect(registrationIsOpen(fri, at("2026-12-04T19:31:00+05:30"))).toBe(false);
    expect(registrationIsOpen({ ...fri, is_registration_open: false }, at("2026-12-01T10:00:00+05:30"))).toBe(false);
    expect(registrationIsOpen({ ...fri, is_active: false }, at("2026-12-01T10:00:00+05:30"))).toBe(false);
  });
  it("EVT04 policy: upcoming events can be deleted, finished ones archived, test events always deleted", () => {
    const before = at("2026-12-01T10:00:00+05:30");
    const after = at("2026-12-05T10:00:00+05:30");
    expect(eventPolicy(fri, before)).toMatchObject({ upcoming: true, past: false, can_delete: true, can_archive: false });
    expect(eventPolicy(fri, after)).toMatchObject({ upcoming: false, past: true, can_delete: false, can_archive: true });
    expect(eventPolicy({ ...fri, archived_at: "2026-12-06T00:00:00Z" }, after)).toMatchObject({ archived: true, can_archive: false, can_delete: false });
    expect(eventPolicy({ ...fri, is_test: true }, after).can_delete).toBe(true);
    expect(eventPolicy({ event_date: "bad", event_time: "x" }, after)).toMatchObject({ upcoming: false, past: false, can_delete: false });
  });
  it("EVT05 Zoom meeting id is 9 to 11 digits or empty", () => {
    expect(parseMeetingId("")).toBeNull();
    expect(parseMeetingId(undefined)).toBeNull();
    expect(parseMeetingId(" 12345678901 ")).toBe("12345678901");
    expect(() => parseMeetingId("1234")).toThrow(/9–11 digits/);
    expect(() => parseMeetingId("1234 5678 90")).toThrow();
    expect(() => parseMeetingId(123456789)).toThrow();
  });
});

import { clock12, splitRange } from "../../src/lib/events/time";
describe("time inputs", () => {
  it("EVT06 time pickers convert to OSF's 12-hour range text and back", () => {
    expect(clock12("19:00")).toBe("7:00 PM");
    expect(clock12("00:05")).toBe("12:05 AM");
    expect(clock12("12:30")).toBe("12:30 PM");
    expect(clock12("25:00")).toBeNull();
    expect(splitRange("7:00 PM - 8:30 PM")).toEqual({ start: "19:00", end: "20:30" });
    expect(splitRange("19:00 – 20:00")).toEqual({ start: "19:00", end: "20:00" });
    expect(splitRange("evening")).toBeNull();
  });
});

import { isAttendanceJobWindow, istParts } from "../../src/lib/events/time";
describe("Friday job window (DC-034)", () => {
  it("EVT07 the job runs only on Friday from 8:45 PM India time", () => {
    const at = (s: string) => Date.parse(s);
    expect(isAttendanceJobWindow(at("2026-12-04T20:45:00+05:30"))).toBe(true); // Friday
    expect(isAttendanceJobWindow(at("2026-12-04T20:44:59+05:30"))).toBe(false);
    expect(isAttendanceJobWindow(at("2026-12-04T23:59:00+05:30"))).toBe(true);
    expect(isAttendanceJobWindow(at("2026-12-05T00:10:00+05:30"))).toBe(false); // Saturday
    expect(isAttendanceJobWindow(at("2026-12-03T21:00:00+05:30"))).toBe(false); // Thursday
    // 15:30 UTC on Friday is already 21:00 IST; 15:00 UTC on Friday is 20:30 IST, too early
    expect(isAttendanceJobWindow(at("2026-12-04T15:30:00Z"))).toBe(true);
    expect(isAttendanceJobWindow(at("2026-12-04T15:00:00Z"))).toBe(false);
    expect(istParts(at("2026-12-04T22:00:00Z"))).toMatchObject({ weekday: 6, day: "2026-12-05" }); // 03:30 Saturday IST
  });
});

import { programWeek } from "../../src/lib/events/time";
import { noticeQuery, noticeText } from "../../src/lib/notices";
describe("dashboard helpers (DC-050)", () => {
  it("UIX10 the programme week follows OSF's rule: week 1 up to the first Friday, then one more every 7 days, at most 52", () => {
    expect(programWeek(Date.parse("2026-07-10T00:00:00Z"))).toBe(1);
    expect(programWeek(Date.parse("2026-07-17T23:59:59Z"))).toBe(1);
    expect(programWeek(Date.parse("2026-07-18T00:00:00Z"))).toBe(2);
    expect(programWeek(Date.parse("2026-12-03T10:00:00Z"))).toBe(21); // as shown on the live OSF dashboard
    expect(programWeek(Date.parse("2028-01-01T00:00:00Z"))).toBe(52);
  });
  it("UIX11 confirmations come from a fixed list of codes and a plain episode number", () => {
    expect(noticeText("saved", "21")).toBe("Episode 21 was saved. Your changes are in place.");
    expect(noticeText("created", undefined)).toBe("The event was created.");
    expect(noticeText("trashed", "<script>")).toBe("The event was moved to Event trash. You can restore it from here.");
    expect(noticeText("hacked", "21")).toBeNull();
    expect(noticeText(undefined, "21")).toBeNull();
    expect(noticeQuery("saved", 21)).toBe("notice=saved&ep=21");
    expect(noticeQuery("archived", null)).toBe("notice=archived");
  });
});
