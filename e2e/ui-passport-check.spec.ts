import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSK-01: the public Passport check page (board 88) against the board's card for each state (computed styles at 1280px, signed out) and the screenshot for docs/shots.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const ids = JSON.parse(execSync("npx tsx e2e/ui-passport-check-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/FIX:(.+)/)![1]!) as Record<"active" | "deactivated" | "expired", string>;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", WHITE = "rgb(255, 255, 255)";
const SHADOW = "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px";
const STATES = {
  active: { dot: ["rgb(230, 243, 231)", "rgb(47, 138, 54)"], label: "Active", head: "This passport is valid" },
  deactivated: { dot: ["rgb(251, 233, 231)", "rgb(192, 57, 43)"], label: "Deactivated", head: "This passport is no longer valid" },
  expired: { dot: ["rgb(251, 241, 221)", "rgb(183, 121, 31)"], label: "Expired", head: "This passport has expired" },
} as const;

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1280, height: 900 }); });

test("DSK-01 Passport check matches board 88 at 1280px for Active, Deactivated, Expired and Not found", async ({ page }) => {
  for (const key of ["active", "deactivated", "expired"] as const) {
    const s = STATES[key];
    await page.goto(`/verify/passport/${ids[key]}`);
    await expect(page.getByText(s.head)).toBeVisible();
    expect.soft(await style(page, ".one-card", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow"]), key).toEqual({ "padding-top": "26px", "padding-left": "26px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": SHADOW });
    expect.soft(await style(page, ".pp-stat", ["column-gap"]), key).toEqual({ "column-gap": "10px" });
    expect.soft(await style(page, ".pp-dot", ["width", "height", "border-radius", "background-color", "color", "font-weight"]), key).toEqual({ width: "34px", height: "34px", "border-radius": "50%", "background-color": s.dot[0], color: s.dot[1], "font-weight": "700" });
    expect.soft(await style(page, ".pp-stat .one-badge:not(.pp-dot)", ["font-size", "padding-top", "padding-left", "border-radius", "background-color", "color"]), key).toEqual({ "font-size": "12px", "padding-top": "5px", "padding-left": "12px", "border-radius": "999px", "background-color": s.dot[0], color: s.dot[1] });
    expect.soft(await style(page, ".pc-head", ["font-size", "font-weight", "margin-top", "margin-bottom", "color"]), key).toEqual({ "font-size": "20px", "font-weight": "600", "margin-top": "14px", "margin-bottom": "0px", color: INK });
    expect.soft(await style(page, ".one-card > p", ["font-size", "line-height", "color", "margin-top"]), key).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED, "margin-top": "0px" });
    expect.soft(await style(page, ".pc-facts", ["margin-top", "padding-top", "border-top-color", "column-gap", "row-gap"]), key).toEqual({ "margin-top": "16px", "padding-top": "14px", "border-top-color": BORDER, "column-gap": "10px", "row-gap": "10px" });
    expect.soft(await style(page, ".pc-facts .one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color"]), key).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
    expect.soft(await style(page, ".pc-id", ["font-size", "margin-top"]), key).toEqual({ "font-size": "13px", "margin-top": "4px" });
    expect.soft(await style(page, ".pc-issued", ["font-size", "margin-top"]), key).toEqual({ "font-size": "13.5px", "margin-top": "4px" });
    expect.soft(await style(page, ".pc-note", ["font-size", "line-height", "color", "margin-top"]), key).toEqual({ "font-size": "12px", "line-height": "18px", color: MUTED, "margin-top": "14px" });
    if (key === "active") {
      expect.soft(await style(page, ".pc-title h1", ["font-size", "font-weight", "letter-spacing", "margin-top"])).toEqual({ "font-size": "30px", "font-weight": "600", "letter-spacing": "-0.6px", "margin-top": "0px" });
      expect.soft(await style(page, ".pc-title p.one-muted", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "13.5px", color: MUTED, "margin-top": "6px" });
      expect.soft(await style(page, ".pc-chip", ["font-size", "padding-top", "padding-left", "border-radius", "background-color", "border-top-color", "color"])).toEqual({ "font-size": "12px", "padding-top": "6px", "padding-left": "14px", "border-radius": "999px", "background-color": WHITE, "border-top-color": BORDER, color: MUTED });
      await page.screenshot({ path: "docs/shots/88-built.png", fullPage: true });
    }
  }
  await page.goto("/verify/passport/DOSCLUB-PASS-2222-2222");
  await expect(page.getByText("We could not find this passport")).toBeVisible();
  expect.soft(await style(page, ".one-card .one-eyebrow", ["font-size", "letter-spacing", "color"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", color: MUTED });
  expect.soft(await style(page, ".pc-head", ["font-size", "margin-top"])).toEqual({ "font-size": "20px", "margin-top": "12px" });
  expect.soft(await style(page, ".one-card .pc-try", ["margin-top"])).toEqual({ "margin-top": "14px" });
  expect.soft(await style(page, ".one-card .one-btn", ["font-size", "font-weight", "border-radius", "padding-top", "padding-left", "background-color", "color", "border-top-color"])).toEqual({ "font-size": "12.5px", "font-weight": "500", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px", "background-color": WHITE, color: INK, "border-top-color": BORDER });
  await page.screenshot({ path: "docs/shots/88-notfound-built.png", fullPage: true });
});
