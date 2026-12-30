import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// DC-371: the privacy page is public and says what the owner was shown.
const page = readFileSync("src/app/privacy/page.tsx", "utf8");

describe("privacy page", () => {
  it("PRV-1 is public and covers deletion, payments and contact", () => {
    expect(readFileSync("src/proxy.ts", "utf8")).toContain('"/privacy"');
    for (const text of ["The mobile app does not take payments.", "we delete it within 30 days. Payment records and issued certificates are kept.", "We do not sell your data. The app shows no ads.", "info@descienceosclub.com"]) expect(page).toContain(text);
  });
  it("PRV-2 names every way of signing in, Apple for the iPhone app only (DC-373)", () => {
    expect(page).toContain("You sign in with Google, Microsoft or GitHub, or with Apple in the iPhone app.");
  });
});
