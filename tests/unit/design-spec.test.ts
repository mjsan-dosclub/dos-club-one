import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// DESIGN-SPEC (DC-124, CLAUDE.md section 10): the shared component rules must carry the measured board values.
// This reads the stylesheets, so it fails the moment a shared value drifts. The per-screen Playwright checks come with each screen's PR.
const tokens = readFileSync("src/styles/tokens.css", "utf8");
const css = readFileSync("src/styles/one.css", "utf8");
const rule = (selector: string) => {
  const m = css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`));
  if (!m) throw new Error(`no rule for ${selector}`);
  return m[1]!;
};
const token = (name: string) => tokens.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]?.trim();

describe("Design spec: shared components", () => {
  it("DSN-01 colour tokens equal the spec", () => {
    expect(token("--one-muted")).toBe("#5B6F7A");
    expect(token("--one-border")).toBe("#DCE5EA");
    expect(token("--one-red-tint")).toBe("#FBE9E7");
    expect(token("--one-amber-tint")).toBe("#FBF1DD");
    expect(token("--one-blue-tint")).toBe("#E3F3FA");
    expect(token("--one-green-tint")).toBe("#E6F3E7");
    expect(token("--one-chip")).toBe("#EAF0F3");
    expect(token("--one-disabled-bg")).toBe("#EEF2F4");
    expect(token("--one-disabled-text")).toBe("#6B7B84");
    expect(token("--dos-primary-dark")).toBe("#2F8A36");
    expect(rule(".one-shell")).toMatch(/--text-muted: var\(--one-muted\)/);
  });

  it("DSN-02 Button: Manrope 12.5px, weight 600, spacing 0, pill, 20px side padding, primary green; disabled is flat, not faded", () => {
    const b = rule(".one-btn");
    expect(b).toMatch(/font-family: var\(--font-app\)/);
    expect(b).toMatch(/font-size: 12\.5px/);
    expect(b).toMatch(/font-weight: 600/);
    expect(b).toMatch(/letter-spacing: 0;/);
    expect(b).toMatch(/border-radius: 999px/);
    expect(b).toMatch(/padding: 0 20px/);
    expect(b).toMatch(/background: var\(--dos-primary-dark\)/);
    expect(rule(".one-btn-ghost")).toMatch(/background: var\(--surface\)[^;]*;[^]*border-color: var\(--one-border\)/);
    const d = rule(".one-btn:disabled");
    expect(d).toMatch(/background: var\(--one-disabled-bg\)/);
    expect(d).toMatch(/color: var\(--one-disabled-text\)/);
    expect(d).not.toMatch(/opacity/);
  });

  it("DSN-03 Card: white, 1px border, radius 18px, padding 22px, board shadow", () => {
    const c = rule(".one-card");
    expect(c).toMatch(/background: var\(--surface\)/);
    expect(c).toMatch(/border: 1px solid var\(--one-border\)/);
    expect(c).toMatch(/border-radius: 18px/);
    expect(c).toMatch(/padding: 22px/);
    expect(c).toMatch(/box-shadow: var\(--one-shadow-card\)/);
    expect(token("--one-shadow-card")).toBe("0 8px 24px rgb(16 34 43 / 0.05)");
  });

  it("DSN-04 Pill: Manrope 11px, .03em, 4px 10px, pill radius", () => {
    const p = rule(".one-badge");
    expect(p).toMatch(/font-family: var\(--font-app\)/);
    expect(p).toMatch(/font-size: 11px/);
    expect(p).toMatch(/letter-spacing: 0\.03em/);
    expect(p).toMatch(/padding: 4px 10px/);
    expect(p).toMatch(/border-radius: 999px/);
  });

  it("DSN-05 Banner: radius 14px, padding 12px 14px, gap 12px, 22px round icon; warning border is the 20% line", () => {
    const n = rule(".one-notice");
    expect(n).toMatch(/border-radius: 14px/);
    expect(n).toMatch(/padding: 12px 14px/);
    expect(n).toMatch(/gap: 12px/);
    const i = rule(".one-notice-icon");
    expect(i).toMatch(/width: 22px/);
    expect(i).toMatch(/height: 22px/);
    expect(i).toMatch(/border-radius: 50%/);
    expect(rule(".one-notice-warn")).toMatch(/border-color: var\(--one-amber-line\)/);
  });

  it("DSN-06 Page: main padding 28px 40px, student h1 28px (32px on Events, Certificates, Notifications, Passport), admin h1 28px, button rows gap 10px, stacked blocks 18px apart", () => {
    expect(rule(".one-app-main")).toMatch(/padding: 28px 40px/);
    expect(rule(".one-app-main h1")).toMatch(/font-size: 28px/);
    expect(rule(".one-student h1.m-h1-lg")).toMatch(/font-size: 32px/); // DC-148: 28px by default, 32px only where the board draws it
    expect(rule(".one-actions")).toMatch(/gap: 10px/);
    expect(rule(".m-gap")).toMatch(/margin-top: 18px/);
    expect(rule(".one-shell")).toMatch(/background-size: 36px 36px/);
  });

  it("DSN-07 Header: 12px 40px, white 95%, logo 30px; nav pills 8px 14px, 13px, weight 500", () => {
    expect(rule(".one-app-header")).toMatch(/padding: 12px 40px/);
    expect(rule(".one-app-header")).toMatch(/background: var\(--one-header-bg\)/);
    expect(token("--one-header-bg")).toBe("rgb(255 255 255 / 0.95)");
    expect(rule(".one-app-header .one-brand img")).toMatch(/height: 30px/);
    const nav = rule(".m-nav a, .m-nav .m-nav-soon");
    expect(nav).toMatch(/padding: 8px 14px/);
    expect(nav).toMatch(/font-size: 13px/);
    expect(nav).toMatch(/font-weight: 500/);
  });

  it("DSN-08 Eyebrow label: mono 11px, .1em, uppercase", () => {
    const e = rule(".one-eyebrow");
    expect(e).toMatch(/font-size: 11px/);
    expect(e).toMatch(/letter-spacing: 0\.1em/);
    expect(e).toMatch(/text-transform: uppercase/);
  });
});
