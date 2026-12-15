import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-28: the Super Admin Chapters list (board 39) at 1280px.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = () => execSync("npx tsx e2e/ui-chapters-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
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
const BTN = { "font-size": "12.5px", "font-weight": "600", "letter-spacing": "normal", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px" };
const widths = (page: Page, sel: string) => page.evaluate((s) => Array.from(document.querySelector(s)!.children).map((e) => Math.round(e.getBoundingClientRect().width)), sel);

test("DSC-28 Chapters matches board 39 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/chapters");
  await expect(page.getByRole("heading", { level: 1, name: "Chapters" })).toBeVisible();
  expect.soft(await style(page, ".ops-pagehead h1", ["font-size", "font-weight", "letter-spacing"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px" });
  await expect(page.locator(".ops-pagehead .one-sub")).toHaveText("College chapters and the common DOS Club chapter.");
  await expect(page.locator(".ops-pagehead .one-btn").last()).toHaveText("Create chapter");
  expect.soft(await style(page, ".ops-pagehead .one-btn:not(.one-btn-ghost)", ["height", ...Object.keys(BTN), "background-color", "color"])).toEqual({ height: "41px", ...BTN, "background-color": GREEN, color: WHITE });
  expect.soft(await style(page, ".ch-table", ["border-radius", "border-top-color", "overflow-x", "background-color"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "overflow-x": "hidden", "background-color": WHITE });
  await expect(page.locator(".ch-th > div")).toHaveText(["Chapter", "Seats", "Used", "Term", "Status", "Actions"]);
  expect.soft(await style(page, ".ch-th", ["display", "column-gap", "padding-top", "padding-left", "font-size", "letter-spacing", "text-transform", "color", "background-color", "border-bottom-color"])).toEqual({ display: "grid", "column-gap": "12px", "padding-top": "12px", "padding-left": "16px", "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED, "background-color": BG, "border-bottom-color": BORDER });
  const w = await widths(page, ".ch-th");
  const fr = w[1]! / 0.8;
  expect([w[0]! / fr, w[1]! / fr, w[2]! / fr, w[3]! / fr, w[4]! / fr, w[5]! / fr].map((n) => Math.round(n * 10) / 10)).toEqual([1.8, 0.8, 0.8, 1.2, 1, 1.2]);
  expect.soft(await style(page, ".ch-row", ["column-gap", "padding-top", "padding-left", "font-size", "border-bottom-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "16px", "font-size": "13.5px", "border-bottom-color": BORDER });
  const row = (name: string) => page.locator(".ch-row", { hasText: name });
  await expect(row("Ch Sample College of Engineering").locator("> div")).toHaveText(["Ch Sample College of Engineering", "75", "0", /^\d{1,2} \w{3,4} 20\d\d – \d{1,2} \w{3,4} 20\d\d$/, "Active", "Open"]);
  await expect(row("Ch Other College").locator("> div")).toHaveText(["Ch Other College", "50", "0", /^Starts \d{1,2} \w{3,4} 20\d\d$/, "Not started", "Open"]);
  await expect(row("Ch Old College").locator("> div")).toHaveText(["Ch Old College", "60", "0", /^Ended \d{1,2} \w{3,4} 20\d\d$/, /^Grace: \d days?$/, "Open"]);
  await expect(page.locator(".ch-row", { hasText: "DOS Club common chapter" }).locator("> div").nth(1)).toHaveText("—");
  expect.soft(await style(page, ".ch-row b", ["font-weight", "font-size"])).toEqual({ "font-weight": "700", "font-size": "13.5px" });
  expect.soft(await row("Ch Sample College of Engineering").locator(".one-badge").evaluate((e) => Object.fromEntries(["font-size", "letter-spacing", "padding-top", "padding-left", "border-radius", "color", "background-color"].map((p) => [p, getComputedStyle(e).getPropertyValue(p)])))).toEqual({ "font-size": "11px", "letter-spacing": "0.33px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: "rgb(47, 138, 54)", "background-color": "rgb(230, 243, 231)" });
  expect.soft(await row("Ch Old College").locator(".one-badge").evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor])).toEqual(["rgb(183, 121, 31)", "rgb(251, 241, 221)"]);
  expect.soft(await row("Ch Other College").locator(".one-badge").evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor])).toEqual([MUTED, "rgb(234, 240, 243)"]);
  expect.soft(await style(page, ".ch-row .one-btn", ["height", ...Object.keys(BTN), "background-color", "color", "border-top-color"])).toEqual({ height: "41px", ...BTN, "background-color": WHITE, color: INK, "border-top-color": BORDER });
  await expect(page.locator(".one-notice")).toContainText("Every student belongs to exactly one chapter");
  await page.screenshot({ path: "docs/shots/39-built.png", fullPage: true });
});
