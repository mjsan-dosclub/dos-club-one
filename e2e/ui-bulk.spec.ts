import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSBK-01: the built Bulk upload page, step 1 (Choose file), against board 79 at 1280px. Values are copied from the board's inline styles.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const token = () => execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)";
const MUTED = "rgb(91, 111, 122)";
const BORDER = "rgb(220, 229, 234)";
const GREEN = "rgb(47, 138, 54)";
const RED = "rgb(192, 57, 43)";
const WHITE = "rgb(255, 255, 255)";
const SHADOW = "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px";
const MONO = "11px";

test("DSBK-01 Bulk upload step 1 matches board 79 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: token(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1160 });
  await page.goto("/hackathons/events/bulk");
  await expect(page.getByRole("heading", { level: 1, name: "Bulk upload" })).toBeVisible();

  // Title block
  expect.soft(await style(page, ".bk-head h1", ["font-size", "font-weight", "letter-spacing", "margin-top", "margin-bottom"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px", "margin-top": "0px", "margin-bottom": "0px" });
  expect.soft(await style(page, ".bk-head p", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED, "margin-top": "0px" });
  expect.soft(await style(page, ".bk-head", ["margin-bottom"])).toEqual({ "margin-bottom": "16px" });

  // Module row
  expect.soft(await style(page, ".bk-module", ["column-gap", "margin-bottom", "font-size", "color"])).toEqual({ "column-gap": "8px", "margin-bottom": "14px", "font-size": "12.5px", color: MUTED });
  expect.soft(await style(page, ".bk-pill-mod", ["font-size", "letter-spacing", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": MONO, "letter-spacing": "0.33px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: MUTED, "background-color": "rgb(234, 240, 243)" });

  // Stepper
  expect.soft(await style(page, ".bk-steps", ["padding-top", "padding-left", "border-radius", "border-top-color", "background-color", "box-shadow", "margin-bottom"])).toEqual({ "padding-top": "16px", "padding-left": "16px", "border-radius": "18px", "border-top-color": BORDER, "background-color": WHITE, "box-shadow": SHADOW, "margin-bottom": "16px" });
  expect.soft(await style(page, ".bk-dot", ["width", "height", "border-radius", "font-size", "font-weight"], 0)).toEqual({ width: "28px", height: "28px", "border-radius": "50%", "font-size": "13px", "font-weight": "700" });
  expect.soft(await style(page, ".bk-steps li", ["column-gap", "font-size", "font-weight", "color"], 0)).toEqual({ "column-gap": "10px", "font-size": "14px", "font-weight": "600", color: INK });
  expect.soft(await style(page, ".bk-dot", ["background-color", "border-top-color", "color"], 0)).toEqual({ "background-color": GREEN, "border-top-color": GREEN, color: WHITE });
  expect.soft(await style(page, ".bk-steps li", ["font-weight", "color"], 1)).toEqual({ "font-weight": "500", color: MUTED });
  expect.soft(await style(page, ".bk-dot", ["background-color", "border-top-color", "color"], 1)).toEqual({ "background-color": WHITE, "border-top-color": BORDER, color: MUTED });
  const line = await page.evaluate(() => { const li = document.querySelectorAll(".bk-steps li")[1]!; const cs = getComputedStyle(li, "::before"); return { height: cs.height, ml: cs.marginLeft, mr: cs.marginRight, bg: cs.backgroundColor }; });
  expect.soft(line).toEqual({ height: "1px", ml: "14px", mr: "14px", bg: BORDER });

  // Two columns
  expect.soft(await style(page, ".bk-two", ["column-gap"])).toMatchObject({ "column-gap": "20px" });
  const [c1, c2] = await page.evaluate(() => [...document.querySelectorAll(".bk-two > *")].map((e) => Math.round(e.getBoundingClientRect().width)));
  expect.soft(Math.abs((c1! / c2!) - 1.5)).toBeLessThan(0.02);
  expect.soft(await style(page, ".bk-col", ["row-gap"])).toEqual({ "row-gap": "16px" });

  // Drop zone
  expect.soft(await style(page, ".bk-drop", ["border-top-width", "border-top-style", "border-top-color", "border-radius", "background-color", "padding-top", "padding-left", "text-align"])).toEqual({ "border-top-width": "2px", "border-top-style": "dashed", "border-top-color": "rgba(47, 138, 54, 0.4)", "border-radius": "18px", "background-color": "rgb(230, 243, 231)", "padding-top": "34px", "padding-left": "34px", "text-align": "center" });
  expect.soft(await style(page, ".bk-drop b", ["font-size", "font-weight"])).toEqual({ "font-size": "16px", "font-weight": "600" });
  expect.soft(await style(page, ".bk-drop p", ["font-size", "line-height", "color"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED });
  expect.soft(await style(page, ".bk-drop .bk-btns", ["margin-top", "column-gap", "justify-content"])).toEqual({ "margin-top": "14px", "column-gap": "10px", "justify-content": "center" });
  expect.soft(await style(page, ".bk-drop .one-btn", ["font-size", "font-weight", "letter-spacing", "border-radius", "padding-top", "padding-left", "background-color", "color"], 0)).toEqual({ "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px", "background-color": GREEN, color: WHITE });
  expect.soft(await style(page, ".bk-drop .one-btn", ["background-color", "color", "border-top-color"], 1)).toEqual({ "background-color": WHITE, color: INK, "border-top-color": BORDER });

  // Cards: Column guide and What happens next
  expect.soft(await style(page, ".bk-card", ["padding-top", "padding-left", "border-radius", "border-top-color", "background-color", "box-shadow"], 0)).toEqual({ "padding-top": "22px", "padding-left": "22px", "border-radius": "18px", "border-top-color": BORDER, "background-color": WHITE, "box-shadow": SHADOW });
  expect.soft(await style(page, ".bk-card .one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color"], 0)).toEqual({ "font-size": MONO, "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".bk-guide", ["margin-top", "font-size", "line-height", "color"], 0)).toEqual({ "margin-top": "10px", "font-size": "13px", "line-height": "20.8px", color: INK });
  expect.soft(await style(page, ".bk-guide", ["margin-top"], 1)).toEqual({ "margin-top": "8px" });
  expect.soft(await style(page, ".bk-guide .one-mono", ["font-size"])).toEqual({ "font-size": "12px" });
  expect.soft(await style(page, ".bk-col > .bk-card > p:last-child", ["margin-top", "font-size", "line-height", "color"])).toEqual({ "margin-top": "8px", "font-size": "13px", "line-height": "20.8px", color: MUTED });
  expect.soft(await style(page, ".bk-li", ["column-gap", "font-size", "padding-top", "padding-bottom", "border-top-color", "line-height", "margin-top"], 0)).toEqual({ "column-gap": "8px", "font-size": "13px", "padding-top": "8px", "padding-bottom": "8px", "border-top-color": BORDER, "line-height": "18.2px", "margin-top": "0px" });
  expect.soft(await style(page, ".bk-li span", ["color", "font-weight"])).toEqual({ color: GREEN, "font-weight": "700" });
  await page.screenshot({ path: "docs/shots/79-built.png", fullPage: true });

  // States: a wrong file type shows the board's problem card (padding 18, title 15/600 red, button 12px under)
  await page.locator('input[type=file]').setInputFiles({ name: "events.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("x") });
  await expect(page.getByText("Please choose a .csv file")).toBeVisible();
  expect.soft(await style(page, ".bk-prob", ["padding-top", "padding-left", "border-radius", "box-shadow"])).toEqual({ "padding-top": "18px", "padding-left": "18px", "border-radius": "18px", "box-shadow": SHADOW });
  expect.soft(await style(page, ".bk-prob h3", ["font-size", "font-weight", "margin-top", "color"])).toEqual({ "font-size": "15px", "font-weight": "600", "margin-top": "8px", color: RED });
  expect.soft(await style(page, ".bk-prob p", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED, "margin-top": "0px" });
  expect.soft(await style(page, ".bk-prob .bk-btns", ["margin-top"])).toEqual({ "margin-top": "12px" });
  await page.screenshot({ path: "docs/shots/79-built-error.png", fullPage: true });
});
