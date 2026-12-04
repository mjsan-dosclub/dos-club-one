import { describe, it, expect } from "vitest";
import { emailProblemText } from "../../src/lib/email-problem";

describe("why an invite email was not sent", () => {
  it("EML14 each reason gets its own plain sentence and unknown ones a safe default; nothing technical or personal leaks", () => {
    const all = ["not_configured", "rejected", "rate_limited", "unavailable", "suppressed", "something_else", undefined].map(emailProblemText);
    expect(new Set(all.slice(0, 5)).size).toBe(5);
    expect(all[5]).toBe(all[6]);
    for (const t of all) expect(t).not.toMatch(/key|token|@|http|\d{3}/i);
  });
});
