import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Manrope rollout (owner handoff, DC-345): one font family for every web screen. Source-level checks; the browser tests assert the drawn font.
const read = (p: string) => readFileSync(p, "utf8");
const layout = read("src/app/layout.tsx");
const tokens = read("src/styles/tokens.css");
const globals = read("src/app/globals.css");
const one = read("src/styles/one.css");

/** Last value of `prop` across every rule whose selector is exactly `sel` (later rules win, as in the cascade). */
function decl(css: string, sel: string, prop: string): string | undefined {
  const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let found: string | undefined;
  for (const m of css.matchAll(new RegExp(`(?:^|[}\\n])\\s*${esc}\\s*\\{([^}]*)\\}`, "g"))) {
    const d = m[1].match(new RegExp(`(?:^|;|\\s)${prop}\\s*:\\s*([^;]+)`));
    if (d) found = d[1].trim();
  }
  return found;
}

describe("Manrope on the web", () => {
  it("WEB-FNT-1 the root layout loads Manrope once (400 to 700) and nothing else", () => {
    expect(layout).toMatch(/import \{ Manrope \} from "next\/font\/google"/);
    expect(layout).toMatch(/Manrope\(\{[^}]*variable: "--font-manrope"/);
    expect(layout).toMatch(/weight: \["400", "500", "600", "700"\]/);
    expect(layout).not.toMatch(/Space_Grotesk|JetBrains_Mono/);
    expect(layout.match(/next\/font\/google/g)).toHaveLength(1);
  });

  it("WEB-FNT-2 one shared token carries the family and every old token points at it", () => {
    expect(tokens).toMatch(/--font-app:\s*var\(--font-manrope\)/);
    expect(tokens).toMatch(/--font-display:\s*var\(--font-app\)/);
    expect(tokens).toMatch(/--font-body:\s*var\(--font-app\)/);
    expect(tokens).not.toMatch(/jetbrains|space-grotesk/i);
    for (const css of [tokens, globals, one]) expect(css).not.toMatch(/JetBrains|Space Grotesk|--font-jetbrains|--font-space-grotesk/);
  });

  it("WEB-FNT-3 only real code and key material still use the code font", () => {
    const allowed = new Set([".one-codegrid", ".one-key", ".seat-copybox", ".sl-code", ".em-text pre"]);
    const used = new Set<string>();
    for (const m of one.matchAll(/(?:^|[}\n])\s*([^{}\n]+?)\s*\{[^}]*var\(--font-code\)[^}]*\}/g)) used.add(m[1].trim());
    expect([...used].sort()).toEqual([...allowed].sort());
    expect(tokens).toMatch(/--font-code:\s*ui-monospace/);
  });

  it("WEB-FNT-4 buttons are 600 with normal spacing", () => {
    for (const sel of [".one-btn", ".m-skills .btn", ".m-li summary", ".vf-signin", ".btn"]) {
      const css = sel === ".btn" ? globals : one;
      expect(decl(css, sel, "font-weight"), sel).toBe("600");
      expect(decl(css, sel, "letter-spacing") ?? "0", sel).toMatch(/^0(px)?$/);
    }
    expect(decl(one, ".m-cert-acts .m-li summary", "letter-spacing")).toMatch(/^0(px)?$/);
    expect(decl(one, ".one-provider", "font-weight")).toBe("600");
  });

  it("WEB-FNT-5 chips and choice labels are 600 with normal spacing", () => {
    for (const sel of [".m-skills .chip", ".pc-chip", ".zing-follow-chip", ".cf-field .cf-modes label"]) {
      expect(decl(one, sel, "font-weight"), sel).toBe("600");
      expect(decl(one, sel, "letter-spacing") ?? "0", sel).toMatch(/^0(px)?$/);
    }
    expect(decl(globals, ".chip", "font-weight")).toBe("600");
  });

  it("WEB-FNT-6 input values and placeholders are 400 with normal spacing", () => {
    expect(one).toMatch(/\/\* font roles \(DC-345\) \*\//);
    const tail = one.slice(one.indexOf("/* font roles (DC-345) */"));
    expect(tail).toMatch(/font-family:\s*var\(--font-app\)/);
    expect(tail).toMatch(/font-weight:\s*400/);
    expect(tail).toMatch(/letter-spacing:\s*normal/);
    expect(tail).toMatch(/::placeholder/);
  });

  it("WEB-FNT-7 badges and section labels keep their board spacing, in Manrope", () => {
    expect(decl(one, ".one-badge", "letter-spacing")).toBe("0.03em");
    expect(decl(one, ".one-eyebrow", "letter-spacing")).toBe("0.1em");
    expect(decl(one, ".one-eyebrow", "text-transform")).toBe("uppercase");
    expect(decl(one, ".one-badge", "font-family")).toBe("var(--font-app)");
    expect(decl(one, ".one-eyebrow", "font-family")).toBe("var(--font-app)");
  });
});
