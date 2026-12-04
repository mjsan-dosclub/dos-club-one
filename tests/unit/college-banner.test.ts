import { describe, it, expect } from "vitest";
import { chapterBanner } from "@/lib/college-banner";

describe("chapter end banner (board 93)", () => {
  it("CBN-01 nothing before 30 days; blue from 30 to 8 days, dismissible; copy as the board", () => {
    expect(chapterBanner("2027-11-14", "2027-10-01")).toBeNull(); // 44 days
    expect(chapterBanner("2027-11-14", "2027-10-14")).toBeNull(); // 31 days
    expect(chapterBanner("2027-11-14", "2027-10-15")).toEqual({ tone: "info", title: "Your chapter ends in 30 days", body: "The chapter ends on 14 Nov 2027. Open Subscription to plan the renewal.", dismissible: true, openSubscription: true }); // 30 days is the first banner day
    expect(chapterBanner("2027-11-14", "2027-10-16")).toEqual({ tone: "info", title: "Your chapter ends in 29 days", body: "The chapter ends on 14 Nov 2027. Open Subscription to plan the renewal.", dismissible: true, openSubscription: true });
    expect(chapterBanner("2027-11-14", "2027-11-06")).toMatchObject({ tone: "info", title: "Your chapter ends in 8 days" });
  });

  it("CBN-02 amber from 7 days, dismissible; at 1 day and on the end date it cannot be dismissed", () => {
    expect(chapterBanner("2027-11-14", "2027-11-07")).toEqual({ tone: "warn", title: "Your chapter ends in 7 days", body: "Students lose access after 14 Nov 2027. Contact DOS Club to renew.", dismissible: true });
    expect(chapterBanner("2027-11-14", "2027-11-12")).toMatchObject({ tone: "warn", title: "Your chapter ends in 2 days", dismissible: true });
    expect(chapterBanner("2027-11-14", "2027-11-13")).toEqual({ tone: "warn", title: "Your chapter ends tomorrow", body: "Students lose access after the end date. Contact DOS Club to renew.", dismissible: false });
    expect(chapterBanner("2027-11-14", "2027-11-14")).toMatchObject({ tone: "warn", dismissible: false });
  });

  it("CBN-03 after the end it is red, cannot be dismissed, and shows what students see", () => {
    expect(chapterBanner("2027-11-14", "2027-11-15")).toEqual({ tone: "danger", title: "Your chapter has ended", body: "Students now see: Your college membership has ended. Contact DOS Club to renew.", dismissible: false });
    expect(chapterBanner("2027-11-14", "2028-02-01")?.tone).toBe("danger");
  });
});
