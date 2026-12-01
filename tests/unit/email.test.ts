import { describe, it, expect } from "vitest";
import { emailAssets, approvalRequest, approvalResult, certificateIssued, paidWelcome, paymentFailed, renewalReminder, safeUrl, studentInvite, type Email } from "../../src/server/email/templates";

const U = "https://one.descienceosclub.com/invite/abc123";
const all = (): Email[] => [
  studentInvite({ firstName: "Asha", chapterName: "Example College", inviteUrl: U }),
  paidWelcome({ firstName: "Ravi", inviteUrl: U, receiptNo: "R-1001", paidOn: "1 Dec 2026", amountRupees: 1000 }),
  ...([30, 14, 7, 1, 0] as const).map((d) => renewalReminder({ adminName: "Meena", chapterName: "Example College", endDate: "31 Dec 2026", daysLeft: d, seatsUsed: 80, seatsTotal: 100 })),
  approvalRequest({ adminName: "Meena", chapterName: "Example College", signedInEmail: "a.sha@gmail.com", provider: "Google", enrolledName: "Asha K", enrolledEmail: "asha@college.example.test", approveUrl: U }),
  approvalResult({ firstName: "Asha", chapterName: "Example College", approved: true, signInUrl: U }),
  approvalResult({ firstName: "Asha", chapterName: "Example College", approved: false, signInUrl: U }),
  paymentFailed({ firstName: "Ravi", retryUrl: U }),
  certificateIssued({ firstName: "Asha", episodeTitle: "Episode 21", sessionDate: "5 Dec 2026", certificateUrl: U, verifyUrl: "https://osf.descienceosclub.com/verify/xyz" }),
];

describe("emails", () => {
  it("EML-01 every template renders subject, html and text with no leftovers", () => {
    for (const e of all()) {
      expect(e.subject.length).toBeGreaterThan(5);
      for (const s of [e.subject, e.html, e.text]) expect(s).not.toMatch(/undefined|\{\{|NaN|\[object/);
      expect(e.html.startsWith("<!DOCTYPE html>")).toBe(true);
    }
  });
  it("EML-02 names and values are HTML-escaped", () => {
    const e = studentInvite({ firstName: "<script>x</script>", chapterName: 'A "B" & C', inviteUrl: U });
    expect(e.html).not.toContain("<script>");
    expect(e.html).toContain("&lt;script&gt;");
    expect(e.html).toContain("A &quot;B&quot; &amp; C");
  });
  it("EML-03 only https links are accepted", () => {
    expect(() => safeUrl("http://x.test/a")).toThrow();
    expect(() => safeUrl("javascript:alert(1)")).toThrow();
    expect(() => studentInvite({ firstName: "A", chapterName: "C", inviteUrl: "data:text/html,x" })).toThrow();
  });
  it("EML-04 renewal reminders differ by days left; the end-date email mentions the 7-day grace", () => {
    const subs = ([30, 14, 7, 1, 0] as const).map((d) => renewalReminder({ adminName: "M", chapterName: "C", endDate: "31 Dec 2026", daysLeft: d, seatsUsed: 1, seatsTotal: 2 }));
    expect(new Set(subs.map((s) => s.subject)).size).toBe(5);
    expect(subs[4]!.text).toContain("7-day grace");
  });
  it("EML-05 invite carries the link in html and text, 52 weeks, 14-day expiry, and never asks for credentials", () => {
    const e = studentInvite({ firstName: "Asha", chapterName: "C", inviteUrl: U });
    expect(e.html).toContain(`href="${U}"`);
    expect(e.text).toContain(U);
    expect(e.text).toContain("52 weeks");
    expect(e.text).toContain("14 days");
    expect(e.text).toContain("never ask for your password");
  });
  it("EML-06 the certificate email shows no speaker details", () => {
    const e = certificateIssued({ firstName: "A", episodeTitle: "Episode 21", sessionDate: "5 Dec 2026", certificateUrl: U, verifyUrl: "https://osf.descienceosclub.com/verify/x" });
    expect(e.html.toLowerCase()).not.toContain("speaker");
  });
  it("EML-07 paid emails state the no-refund rule; the receipt shows the amount", () => {
    const e = paidWelcome({ firstName: "R", inviteUrl: U, receiptNo: "R-1", paidOn: "1 Dec 2026", amountRupees: 1000 });
    expect(e.text).toContain("non-refundable");
    expect(e.text).toContain("Rs 1,000");
  });
  it("EML-08 the header shows the DOS Club logo image when a logo URL is set, and a text wordmark otherwise", () => {
    emailAssets.logoUrl = "https://one.descienceosclub.com/brand/dos-club-logo.png";
    const withLogo = studentInvite({ firstName: "A", chapterName: "C", inviteUrl: U }).html;
    expect(withLogo).toContain('src="https://one.descienceosclub.com/brand/dos-club-logo.png"');
    expect(withLogo).toContain('alt="Descience Open Source Club"');
    emailAssets.logoUrl = undefined;
    const prev = process.env.APP_ORIGIN;
    process.env.APP_ORIGIN = "http://localhost:3000";
    expect(studentInvite({ firstName: "A", chapterName: "C", inviteUrl: U }).html).not.toContain("<img");
    process.env.APP_ORIGIN = prev;
  });
});
