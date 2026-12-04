import { describe, it, expect } from "vitest";
import { canContinueToPayment, gatewayCharge, priceTier, renewalBanner, renewalDates, renewalQuote, REMINDER_DAYS, termState, yearOptions, type RateCard } from "@/lib/renewal";

// The rate card comes from Billing settings (DC-162, DC-163); these are the values the owner set, passed in as data.
const CARD: RateCard = { studying: 1000, passedUnderOne: 2500, passedOverOne: 5000, gatewayPercent: 3 };

describe("renewal price tier (DC-162, DC-165)", () => {
  it("REN-01 a passing year in the future is studying; this calendar year or the one before is under 1 year; earlier is over 1 year", () => {
    expect(priceTier({ passOutYear: 2030, today: "2027-12-15" })).toBe("STUDYING");
    expect(priceTier({ passOutYear: 2028, today: "2027-12-15" })).toBe("STUDYING");
    expect(priceTier({ passOutYear: 2027, today: "2027-12-15" })).toBe("UNDER_1Y");
    expect(priceTier({ passOutYear: 2026, today: "2027-03-10" })).toBe("UNDER_1Y"); // DC-165 example
    expect(priceTier({ passOutYear: 2025, today: "2027-03-10" })).toBe("OVER_1Y"); // DC-165 example
  });
  it("REN-02 the cut-off follows the calendar year in India, not the academic year: 1 Jan moves a year across", () => {
    expect(priceTier({ passOutYear: 2026, today: "2027-12-31" })).toBe("UNDER_1Y");
    expect(priceTier({ passOutYear: 2026, today: "2028-01-01" })).toBe("OVER_1Y");
  });
  it("REN-03 a master's claim under review or approved prices Rs 1000; a refused or missing one does not lower the price", () => {
    expect(priceTier({ passOutYear: 2025, today: "2027-03-10", masters: "UNDER_REVIEW" })).toBe("MASTERS");
    expect(priceTier({ passOutYear: 2025, today: "2027-03-10", masters: "APPROVED" })).toBe("MASTERS");
    expect(priceTier({ passOutYear: 2025, today: "2027-03-10", masters: "NOT_APPROVED" })).toBe("OVER_1Y");
    expect(priceTier({ passOutYear: 2025, today: "2027-03-10", masters: "NONE" })).toBe("OVER_1Y");
  });
  it("REN-04 the price comes from the rate card, the gateway charge is its own line, and the total is both", () => {
    expect(renewalQuote({ passOutYear: 2030, today: "2027-12-15", card: CARD })).toEqual({ tier: "STUDYING", price: 1000, gatewayCharge: 30, total: 1030 });
    expect(renewalQuote({ passOutYear: 2027, today: "2027-12-15", card: CARD })).toEqual({ tier: "UNDER_1Y", price: 2500, gatewayCharge: 75, total: 2575 });
    expect(renewalQuote({ passOutYear: 2025, today: "2027-12-15", card: CARD })).toEqual({ tier: "OVER_1Y", price: 5000, gatewayCharge: 150, total: 5150 });
    expect(renewalQuote({ passOutYear: 2025, today: "2027-12-15", masters: "APPROVED", card: CARD })).toMatchObject({ tier: "MASTERS", price: 1000 });
    // a saved change to the card applies to the next quote
    expect(renewalQuote({ passOutYear: 2030, today: "2027-12-15", card: { ...CARD, studying: 1200, gatewayPercent: 2.5 } })).toEqual({ tier: "STUDYING", price: 1200, gatewayCharge: 30, total: 1230 });
    expect(gatewayCharge(1999, 3)).toBe(59.97);
  });
});

describe("renewal proof gate (DC-161)", () => {
  it("REN-05 Continue to payment is off for a master's claim until it is approved; others can always continue", () => {
    expect(canContinueToPayment({ masters: "NONE" })).toBe(true);
    expect(canContinueToPayment({ masters: "NOT_APPROVED", claimed: false })).toBe(true);
    expect(canContinueToPayment({ masters: "UNDER_REVIEW", claimed: true })).toBe(false);
    expect(canContinueToPayment({ masters: "NOT_APPROVED", claimed: true })).toBe(false);
    expect(canContinueToPayment({ masters: "APPROVED", claimed: true })).toBe(true);
  });
});

describe("renewal dates and term (DC-069, DC-011, D-C)", () => {
  it("REN-06 renewal is due the day after the 52 weeks end; the new term is 52 weeks from then", () => {
    expect(renewalDates("2026-12-15")).toEqual({ lastDay: "2027-12-14", due: "2027-12-15", newStart: "2027-12-15", newLastDay: "2028-12-13" });
  });
  it("REN-07 reminders go out at 30, 14, 7 and 1 days and on the day", () => {
    expect(REMINDER_DAYS).toEqual([30, 14, 7, 1, 0]);
  });
  it("REN-08 the Home banner starts 30 days out: blue to 2 days, amber at 1 day and on the last day; nothing earlier", () => {
    expect(renewalBanner("2027-12-14", "2027-11-13")).toBeNull(); // 31 days
    expect(renewalBanner("2027-12-14", "2027-11-14")).toEqual({ tone: "info", title: "Your membership renews on 15 Dec 2027", body: "30 days left. Renew any time before then." });
    expect(renewalBanner("2027-12-14", "2027-12-13")).toEqual({ tone: "warn", title: "Your membership ends tomorrow", body: "Renew today to keep your access." });
    expect(renewalBanner("2027-12-14", "2027-12-14")).toMatchObject({ tone: "warn", title: "Your membership ends today" });
    expect(renewalBanner("2027-12-14", "2027-12-15")).toBeNull(); // after the end the ended screens take over
  });
  it("REN-09 after the last day: 7 days of grace, then ended", () => {
    expect(termState("2027-12-14", "2027-12-14")).toEqual({ kind: "active", daysLeft: 0 });
    expect(termState("2027-12-14", "2027-12-15")).toEqual({ kind: "grace", daysLeft: 6 });
    expect(termState("2027-12-14", "2027-12-21")).toEqual({ kind: "grace", daysLeft: 0 });
    expect(termState("2027-12-14", "2027-12-22")).toEqual({ kind: "ended" });
  });
});

describe("year of study options at renewal (OQ-112 proposal)", () => {
  it("REN-10 only years after the one at joining, up to the 4th, plus Passed out; a 4th-year joiner can only pick Passed out", () => {
    expect(yearOptions({ yearAtJoining: "1st year" })).toEqual(["2nd year", "3rd year", "4th year", "Passed out"]);
    expect(yearOptions({ yearAtJoining: "3rd year" })).toEqual(["4th year", "Passed out"]);
    expect(yearOptions({ yearAtJoining: "4th year" })).toEqual(["Passed out"]);
    expect(yearOptions({ yearAtJoining: "Passed out" })).toEqual(["Passed out"]);
  });
});
