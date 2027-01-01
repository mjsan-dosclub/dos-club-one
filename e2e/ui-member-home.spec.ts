import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSO-01: the built member Home against canvas board 08 (computed styles at 1280px) and the screenshot for docs/shots.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const token = () => execSync("npx tsx e2e/ui-notifications-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)";
const CARD = ["border-radius", "border-top-color", "box-shadow", "padding-top", "padding-left"];
const SHADOW = "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px";

test.beforeEach(async ({ page, context }) => {
  await context.addCookies([{ name: "dos_member_session", value: token(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
});

test("DSO-01 Home matches board 08 at 1280px", async ({ page }) => {
  await page.goto("/home");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect.soft(await style(page, ".one-app-main", ["padding-top", "padding-left"])).toEqual({ "padding-top": "28px", "padding-left": "40px" });
  expect.soft(await style(page, ".one-app-main h1", ["font-size", "font-weight", "letter-spacing", "margin-top", "color"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px", "margin-top": "0px", color: INK });
  expect.soft(await style(page, ".one-app-main h1 + p", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED, "margin-top": "4px" });
  expect.soft(await style(page, ".m-home", ["column-gap", "margin-top", "grid-template-columns"])).toMatchObject({ "column-gap": "22px", "margin-top": "22px" });
  expect.soft(await style(page, ".m-home-col", ["row-gap"])).toEqual({ "row-gap": "22px" });
  expect.soft(await style(page, ".m-home-col > .one-card", CARD)).toEqual({ "border-radius": "18px", "border-top-color": BORDER, "box-shadow": SHADOW, "padding-top": "26px", "padding-left": "26px" });
  expect.soft(await style(page, ".m-home-col > .one-card .one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".m-three", ["column-gap"])).toEqual({ "column-gap": "16px" });
  expect.soft(await style(page, ".m-small", CARD)).toEqual({ "border-radius": "18px", "border-top-color": BORDER, "box-shadow": SHADOW, "padding-top": "20px", "padding-left": "20px" });
  expect.soft(await style(page, ".m-small h3", ["font-size", "font-weight", "margin-top"])).toEqual({ "font-size": "15px", "font-weight": "600", "margin-top": "0px" });
  expect.soft(await style(page, ".m-side-card", CARD)).toEqual({ "border-radius": "18px", "border-top-color": BORDER, "box-shadow": SHADOW, "padding-top": "22px", "padding-left": "22px" });
  expect.soft(await style(page, ".one-bar", ["height", "border-radius", "background-color", "margin-top"])).toEqual({ height: "8px", "border-radius": "999px", "background-color": "rgb(234, 240, 243)", "margin-top": "14px" });
  expect.soft(await style(page, ".m-small-note", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "12px", color: MUTED, "margin-top": "6px" });
  await page.screenshot({ path: "docs/shots/08-built.png", fullPage: true });
});

test("DSO-01b on a narrower window the bell and name stay beside the logo (DC-384)", async ({ page }) => {
  await page.setViewportSize({ width: 996, height: 800 });
  await page.goto("/home");
  const brand = (await page.locator(".one-app-header .one-brand").boundingBox())!;
  const user = (await page.locator(".one-app-header .one-app-user").boundingBox())!;
  const nav = (await page.locator(".one-app-header .m-nav").boundingBox())!;
  expect(Math.abs(user.y + user.height / 2 - (brand.y + brand.height / 2))).toBeLessThan(4);
  expect(user.x + user.width).toBeGreaterThan(996 - 48);
  expect(nav.y).toBeGreaterThanOrEqual(user.y + user.height);
  await page.screenshot({ path: "docs/shots/08-narrow-built.png" });
});
