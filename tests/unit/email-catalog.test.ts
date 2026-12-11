import { describe, expect, it } from "vitest";
import * as templates from "@/server/email/templates";
import { EMAIL_CATALOG, findTemplate } from "@/server/email/catalog";

// The page that lists every email template (DC-234). A template added to templates.ts without a catalog row fails here, so the page cannot go stale.
const HELPERS = new Set(["esc", "safeUrl"]);
const templateFns = Object.entries(templates).filter(([k, v]) => typeof v === "function" && !HELPERS.has(k)).map(([k]) => k);

describe("email template catalog (DC-234)", () => {
  it("EML-01 every template function in templates.ts has one catalog row, and no row names a template that does not exist", () => {
    expect([...EMAIL_CATALOG.map((t) => t.fn)].sort()).toEqual([...templateFns].sort());
  });

  it("EML-02 every row has a name, when it is sent and who gets it, and a unique id", () => {
    const ids = EMAIL_CATALOG.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of EMAIL_CATALOG) {
      expect(t.name.length, t.id).toBeGreaterThan(2);
      expect(t.when.length, t.id).toBeGreaterThan(5);
      expect(t.who.length, t.id).toBeGreaterThan(3);
      expect(t.variants.length, t.id).toBeGreaterThan(0);
    }
  });

  it("EML-03 every sample renders a subject, HTML and plain text with made-up data only", () => {
    for (const t of EMAIL_CATALOG) {
      for (const v of t.variants) {
        const e = v.build();
        expect(e.subject, `${t.id} ${v.label}`).toBeTruthy();
        expect(e.html, `${t.id} ${v.label}`).toContain("<html");
        expect(e.text, `${t.id} ${v.label}`).toBeTruthy();
        expect(`${e.html}${e.text}`, `${t.id} ${v.label}`).not.toMatch(/undefined|NaN|\[object/);
        const addresses = `${e.html}${e.text}`.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) ?? [];
        for (const a of addresses) expect(a, `${t.id} ${v.label}`).toMatch(/@(example\.test|descienceosclub\.com)\.?$/);
      }
    }
  });

  it("EML-04 findTemplate finds a row by id and returns nothing for an unknown id", () => {
    expect(findTemplate("studentInvite")?.fn).toBe("studentInvite");
    expect(findTemplate("nope")).toBeNull();
  });
});
