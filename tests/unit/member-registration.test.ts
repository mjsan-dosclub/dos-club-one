import { describe, it, expect } from "vitest";
import { registrationSchema, YEAR_OPTIONS, yearOptionsFor } from "../../src/lib/validation/member";
import { describeUserAgent } from "../../src/server/identity/user-agent";

const ok = { fullName: "Meena Ramesh", mobile: "9000012345", yearOfStudy: YEAR_OPTIONS[0], courseStartYear: 2026, passOutYear: 2030, degreeId: "deg-1", departmentId: "dep-1", college: "Sample College of Engineering", whatsappOptIn: false, consent: true };

describe("first-time registration schema (canvas 02-FirstTime)", () => {
  it("REG accepts the form as drawn, trims the name and keeps WhatsApp optional", () => {
    const r = registrationSchema.safeParse({ ...ok, fullName: "  Meena Ramesh  ", whatsappOptIn: undefined });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.fullName).toBe("Meena Ramesh");
      expect(r.data.whatsappOptIn).toBe(false);
    }
  });
  it("REG requires the 18+ consent", () => {
    expect(registrationSchema.safeParse({ ...ok, consent: false }).success).toBe(false);
    expect(registrationSchema.safeParse({ ...ok, consent: undefined }).success).toBe(false);
  });
  it("REG mobile must be exactly 10 digits", () => {
    for (const bad of ["12345", "90000123456", "90000 12345", "abcdefghij", ""]) expect(registrationSchema.safeParse({ ...ok, mobile: bad }).success, bad).toBe(false);
  });
  it("REG requires name, year and college; year must be a listed option", () => {
    expect(registrationSchema.safeParse({ ...ok, fullName: "  " }).success).toBe(false);
    expect(registrationSchema.safeParse({ ...ok, college: "" }).success).toBe(false);
    expect(registrationSchema.safeParse({ ...ok, yearOfStudy: "tenth" }).success).toBe(false);
  });
});

describe("device description for the other-device prompt (canvas 07-Session)", () => {
  it("DEV names browser and operating system, never anything more", () => {
    expect(describeUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36")).toBe("Chrome on Windows");
    expect(describeUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 Edg/126.0")).toBe("Edge on Windows");
    expect(describeUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15")).toBe("Safari on macOS");
    expect(describeUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")).toBe("Safari on iOS");
    expect(describeUserAgent("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36")).toBe("Chrome on Android");
    expect(describeUserAgent("Mozilla/5.0 (X11; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0")).toBe("Firefox on Linux");
    expect(describeUserAgent(null)).toBe("Another device");
    expect(describeUserAgent("curl/8")).toBe("Another device");
  });
});

describe("year of study (DC-065)", () => {
  it("YR01 the list is 1st to 4th year and Passed out; 5th year is refused", () => {
    expect([...YEAR_OPTIONS]).toEqual(["1st year", "2nd year", "3rd year", "4th year", "Passed out"]);
    expect(registrationSchema.safeParse({ ...ok, yearOfStudy: "Passed out" }).success).toBe(true);
    expect(registrationSchema.safeParse({ ...ok, yearOfStudy: "5th year or above" }).success).toBe(false);
  });
});

describe("year list by chapter (DC-066)", () => {
  it("YR02 a college chapter offers 1st to 4th year; the common chapter and no chapter also offer Passed out", () => {
    expect(yearOptionsFor("COLLEGE")).toEqual(["1st year", "2nd year", "3rd year", "4th year"]);
    expect(yearOptionsFor("COMMON")).toContain("Passed out");
    expect(yearOptionsFor(null)).toContain("Passed out");
  });
});
