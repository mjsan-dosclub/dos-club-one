import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-23: the Super Admin Tips page (board 35) at 1280px.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = () => execSync("npx tsx e2e/ui-tips-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", BG = "rgb(244, 247, 249)", WHITE = "rgb(255, 255, 255)", BLUE = "rgb(21, 147, 195)";
const BTN = { "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px" };
const widths = (page: Page, sel: string) => page.evaluate((s) => Array.from(document.querySelector(s)!.children).map((e) => Math.round(e.getBoundingClientRect().width)), sel);

test("DSC-23 Tips matches board 35 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/tips?pick=900001&confirm=delete");
  await expect(page.getByRole("heading", { level: 1, name: "Tips" })).toBeVisible();
  expect.soft(await style(page, ".ops-pagehead h1", ["font-size", "font-weight", "letter-spacing"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px" });
  await expect(page.locator(".ops-pagehead .one-sub")).toHaveText("Short tips shown to students on the website and in the app.");
  await expect(page.locator(".ops-pagehead .one-btn")).toHaveText("New tip");
  expect.soft(await style(page, ".ops-pagehead .one-btn", ["height", ...Object.keys(BTN)])).toEqual({ height: "41px", ...BTN });

  expect.soft(await style(page, ".tp-grid", ["display", "column-gap"])).toEqual({ display: "grid", "column-gap": "20px" });
  const cols = await widths(page, ".tp-grid");
  expect(cols[1]! / cols[0]!).toBeCloseTo(1.3, 1);
  expect.soft(await style(page, ".tp-card", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow", "background-color"])).toEqual({ "padding-top": "24px", "padding-left": "24px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px", "background-color": WHITE });
  await expect(page.locator(".tp-title").first()).toHaveText("New tip");
  expect.soft(await style(page, ".tp-title", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "600" });
  expect.soft(await style(page, ".tp-form", ["row-gap", "margin-top"])).toEqual({ "row-gap": "14px", "margin-top": "12px" });
  await expect(page.locator(".tp-label")).toHaveText(["Tip *", "From episode optional", "Speaker optional", "Domain optional"]);
  expect.soft(await style(page, ".tp-label", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px" });
  expect.soft(await style(page, ".tp-req", ["color"])).toEqual({ color: "rgb(192, 57, 43)" });
  expect.soft(await style(page, ".tp-opt", ["color", "font-weight"])).toEqual({ color: MUTED, "font-weight": "400" });
  expect.soft(await style(page, ".tp-input", ["border-top-width", "border-top-color", "border-radius", "padding-top", "padding-left", "font-size", "background-color"])).toEqual({ "border-top-width": "1px", "border-top-color": BORDER, "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px", "background-color": WHITE });
  await expect(page.locator("#tip-text")).toHaveAttribute("placeholder", "Up to 500 characters");
  await expect(page.locator(".tp-count")).toHaveText("0 of 500");
  expect.soft(await style(page, ".tp-count", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "12px", color: MUTED, "margin-top": "5px" });
  expect.soft(await style(page, ".tp-check input", ["width", "height", "border-top-width", "border-top-color", "border-radius"])).toEqual({ width: "16px", height: "16px", "border-top-width": "1px", "border-top-color": MUTED, "border-radius": "4px" });
  expect.soft(await style(page, ".tp-check", ["column-gap", "font-size", "color"])).toEqual({ "column-gap": "10px", "font-size": "13px", color: INK });
  await expect(page.locator(".tp-form .tp-btns .one-btn")).toHaveText(["Save tip", "Cancel"]);
  expect.soft(await style(page, ".tp-form .tp-btns", ["column-gap"])).toEqual({ "column-gap": "10px" });
  expect.soft(await style(page, ".tp-form .tp-btns .one-btn", ["height", ...Object.keys(BTN)])).toEqual({ height: "41px", ...BTN });

  expect.soft(await style(page, ".tp-table", ["border-radius", "border-top-color", "overflow-x", "background-color"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "overflow-x": "hidden", "background-color": WHITE });
  await expect(page.locator(".tp-th > div")).toHaveText(["Tip", "Episode", "Speaker", "Domain", "Published"]);
  expect.soft(await style(page, ".tp-th", ["display", "column-gap", "padding-top", "padding-left", "font-size", "letter-spacing", "text-transform", "color", "background-color", "border-bottom-color"])).toEqual({ display: "grid", "column-gap": "12px", "padding-top": "12px", "padding-left": "16px", "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED, "background-color": BG, "border-bottom-color": BORDER });
  const w = await widths(page, ".tp-th");
  const fr = (w[0]! / 2.4);
  expect([w[1]! / fr, w[2]! / fr, w[3]! / fr, w[4]! / fr].map((n) => Math.round(n * 10) / 10)).toEqual([0.8, 1, 1, 1.1]);
  expect.soft(await style(page, ".tp-row", ["column-gap", "padding-top", "padding-left", "font-size", "border-bottom-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "16px", "font-size": "13.5px", "border-bottom-color": BORDER });
  await expect(page.locator(".tp-row").first().locator("> div")).toHaveText(["Read the tests before the code. Tip of the week", "EP 20", "Sample Speaker", "Open Source", "27 Nov"]);
  await expect(page.locator(".tp-row").nth(1).locator("> div")).toHaveText(["Make small pull requests.", "EP 19", "Speaker B", "Cloud", "20 Nov"]);
  expect.soft(await style(page, ".tp-pill", ["font-size", "letter-spacing", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "11px", "letter-spacing": "0.33px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: BLUE, "background-color": "rgb(227, 243, 250)" });
  await expect(page.locator(".tp-row-actions .one-btn")).toHaveText(["Edit", "Delete"]);
  expect.soft(await style(page, ".tp-row-actions", ["margin-top", "column-gap"])).toEqual({ "margin-top": "10px", "column-gap": "8px" });
  expect.soft(await style(page, ".tp-row-actions .one-btn-ghost", ["height", ...Object.keys(BTN), "background-color", "color", "border-top-color"])).toEqual({ height: "41px", ...BTN, "background-color": WHITE, color: INK, "border-top-color": BORDER });
  expect.soft(await style(page, ".tp-row-actions .one-btn-link", ["color", "background-color", "height", ...Object.keys(BTN)])).toEqual({ color: BLUE, "background-color": "rgba(0, 0, 0, 0)", height: "41px", ...BTN });
  await expect(page.locator(".tp-confirm")).toContainText("Delete this tip?This permanently removes the tip from the website and app.");
  expect.soft(await style(page, ".tp-confirm", ["margin-top", "padding-top", "border-radius", "border-top-color", "font-size"])).toEqual({ "margin-top": "12px", "padding-top": "12px", "border-radius": "12px", "border-top-color": BORDER, "font-size": "13px" });
  await page.screenshot({ path: "docs/shots/35-built.png", fullPage: true });

  // Edit fills the form; Delete asks, then removes.
  await page.goto("/tips?edit=900002");
  await expect(page.locator(".tp-title").first()).toHaveText("Edit tip");
  await expect(page.locator("#tip-text")).toHaveValue("Make small pull requests.");
  await page.goto("/tips?pick=900002&confirm=delete");
  await page.getByRole("button", { name: "Delete tip" }).click();
  await expect(page.getByText("Tip deleted.")).toBeVisible();
  await expect(page.locator(".tp-row")).toHaveCount(1);
});
