import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-25 and DSC-26: the Super Admin Site settings and Domains pages (board 37) at 1280px.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = () => execSync("npx tsx e2e/ui-settings-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", BG = "rgb(244, 247, 249)", WHITE = "rgb(255, 255, 255)", BLUE = "rgb(21, 147, 195)";
const GREEN = "rgb(47, 138, 54)";
const BTN = { "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px" };
const widths = (page: Page, sel: string) => page.evaluate((s) => Array.from(document.querySelector(s)!.children).map((e) => Math.round(e.getBoundingClientRect().width)), sel);

test("DSC-25 Site settings matches board 37 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/site-settings");
  await expect(page.getByRole("heading", { level: 1, name: "Site settings" })).toBeVisible();
  expect.soft(await style(page, ".ops-pagehead h1", ["font-size", "font-weight", "letter-spacing"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px" });
  await expect(page.locator(".ops-pagehead .one-sub")).toHaveText("Numbers shown on the public website.");
  expect.soft(await style(page, ".ss-card", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow", "background-color"])).toEqual({ "padding-top": "24px", "padding-left": "24px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px", "background-color": WHITE });
  await expect(page.locator(".ss-title")).toHaveText("Club numbers");
  expect.soft(await style(page, ".ss-title", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "600" });
  await expect(page.locator(".ss-sub")).toHaveText("Computed automatically values are shown but cannot be edited.");
  expect.soft(await style(page, ".ss-sub", ["font-size", "line-height", "color", "margin-top", "margin-bottom"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED, "margin-top": "2px", "margin-bottom": "12px" });
  expect.soft(await style(page, ".ss-row", ["display", "column-gap", "margin-bottom", "align-items"])).toEqual({ display: "grid", "column-gap": "12px", "margin-bottom": "12px", "align-items": "flex-end" });
  const w = await widths(page, ".ss-row");
  expect(Math.round((w[1]! / w[0]!) * 10) / 10).toBe(2);
  await expect(page.locator(".ss-row").first().locator(".ss-label")).toHaveText(["Value optional", "Label optional"]);
  expect.soft(await style(page, ".ss-label", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px" });
  expect.soft(await style(page, ".ss-opt", ["color", "font-weight"])).toEqual({ color: MUTED, "font-weight": "400" });
  expect.soft(await style(page, ".ss-input", ["border-top-width", "border-top-color", "border-radius", "padding-top", "padding-left", "font-size", "color", "background-color"])).toEqual({ "border-top-width": "1px", "border-top-color": BORDER, "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px", color: INK, "background-color": WHITE });
  await expect(page.locator(".ss-row input")).toHaveValue(["6000+", "in the DOS community", "20", "episodes so far"][0]!, { timeout: 1000 }).catch(() => undefined);
  expect(await page.locator(".ss-row input").evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value))).toEqual(["6000+", "in the DOS community", "20", "episodes so far"]);
  await expect(page.locator(".ss-row .one-btn")).toHaveText(["Remove", "Remove"]);
  expect.soft(await style(page, ".ss-row .one-btn", ["height", ...Object.keys(BTN), "color", "background-color", "border-top-color"])).toEqual({ height: "41px", ...BTN, color: BLUE, "background-color": "rgba(0, 0, 0, 0)", "border-top-color": "rgba(0, 0, 0, 0)" });
  await expect(page.locator(".ss-btns .one-btn")).toHaveText(["Add number", "Save settings"]);
  expect.soft(await style(page, ".ss-btns", ["column-gap"])).toEqual({ "column-gap": "10px" });
  expect.soft(await style(page, ".ss-btns .one-btn-ghost", ["height", ...Object.keys(BTN), "color", "background-color", "border-top-color"])).toEqual({ height: "41px", ...BTN, color: INK, "background-color": WHITE, "border-top-color": BORDER });
  expect.soft(await style(page, ".ss-btns .one-btn:not(.one-btn-ghost)", ["height", ...Object.keys(BTN), "color", "background-color"])).toEqual({ height: "41px", ...BTN, color: WHITE, "background-color": GREEN });
  await page.screenshot({ path: "docs/shots/37-built.png", fullPage: true });
  // Add, remove and the empty line.
  await page.getByRole("button", { name: "Add number" }).click();
  await expect(page.locator(".ss-row")).toHaveCount(3);
  await page.getByRole("button", { name: "Remove" }).nth(2).click();
  await expect(page.locator(".ss-row")).toHaveCount(2);
});

test("DSC-26 Domains matches board 37 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/site-settings/domains");
  await expect(page.getByRole("heading", { level: 1, name: "Domains" })).toBeVisible();
  await expect(page.locator(".ops-pagehead .one-sub")).toHaveText("Topic domains used for speakers, episodes and tips.");
  await expect(page.locator(".ops-pagehead .one-btn")).toHaveText("New domain");
  expect.soft(await style(page, ".ops-pagehead .one-btn", ["height", ...Object.keys(BTN)])).toEqual({ height: "41px", ...BTN });
  await expect(page.locator(".ss-label")).toHaveText("Name *");
  expect.soft(await style(page, ".ss-req", ["color"])).toEqual({ color: "rgb(192, 57, 43)" });
  await expect(page.locator("#new-domain")).toHaveAttribute("placeholder", "e.g. Data & Analytics");
  expect.soft(await style(page, ".ss-table", ["border-radius", "border-top-color", "overflow-x", "background-color"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "overflow-x": "hidden", "background-color": WHITE });
  expect.soft(await style(page, ".ss-th", ["display", "column-gap", "padding-top", "padding-left", "font-size", "letter-spacing", "text-transform", "color", "background-color", "border-bottom-color"])).toEqual({ display: "grid", "column-gap": "12px", "padding-top": "12px", "padding-left": "16px", "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED, "background-color": BG, "border-bottom-color": BORDER });
  const w = await widths(page, ".ss-th");
  expect(Math.round((w[0]! / w[1]!) * 10) / 10).toBe(2.5);
  expect.soft(await style(page, ".ss-row-d", ["column-gap", "padding-top", "padding-left", "font-size", "border-bottom-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "16px", "font-size": "13.5px", "border-bottom-color": BORDER });
  await expect(page.locator(".ss-row-d > div:first-child")).toHaveText(["Open Source", "Cloud", "Data and Analytics"]);
  await expect(page.locator(".ss-row-d .one-btn")).toHaveText(["Edit", "Edit", "Edit"]);
  expect.soft(await style(page, ".ss-row-d .one-btn", ["height", ...Object.keys(BTN), "color", "background-color", "border-top-color"])).toEqual({ height: "41px", ...BTN, color: INK, "background-color": WHITE, "border-top-color": BORDER });
  await page.screenshot({ path: "docs/shots/37b-built.png", fullPage: true });
  // Edit opens the rename; New domain adds the typed name.
  await page.getByRole("button", { name: "Edit" }).nth(1).click();
  await expect(page.getByLabel("Name for Cloud")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.locator("#new-domain").fill("Design Systems");
  await page.getByRole("button", { name: "New domain" }).click();
  await expect(page.getByText("Design Systems added.")).toBeVisible();
});
