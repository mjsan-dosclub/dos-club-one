import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSNO-01: the built student Notifications page against board 13 (computed styles at 1280px), plus the screenshot for docs/shots.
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

const INK = "rgb(16, 34, 43)";
const MUTED = "rgb(91, 111, 122)";
const BORDER = "rgb(220, 229, 234)";

test("DSNO-01 student Notifications matches board 13 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_member_session", value: token(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/notifications");
  await expect(page.getByRole("heading", { level: 1, name: "Notifications" })).toBeVisible();
  expect.soft(await style(page, ".m-notes-grid", ["column-gap", "grid-template-columns"])).toMatchObject({ "column-gap": "22px" });
  expect.soft(await style(page, ".m-notes-grid h1", ["font-size", "font-weight", "letter-spacing", "margin-top", "color"])).toEqual({ "font-size": "32px", "font-weight": "600", "letter-spacing": "-0.8px", "margin-top": "0px", color: INK });
  expect.soft(await style(page, ".m-notes-grid h1 + p", ["font-size", "line-height", "margin-top", "color"])).toEqual({ "font-size": "13px", "line-height": "19.5px", "margin-top": "6px", color: MUTED });
  expect.soft(await style(page, ".m-notes:not(.m-notes-old)", ["border-radius", "border-top-color", "overflow-x", "box-shadow", "margin-top"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "overflow-x": "hidden", "box-shadow": "none", "margin-top": "18px" });
  expect.soft(await style(page, ".m-notes li", ["padding-top", "padding-left", "column-gap", "align-items", "border-bottom-color", "border-bottom-width"])).toEqual({ "padding-top": "14px", "padding-left": "18px", "column-gap": "14px", "align-items": "flex-start", "border-bottom-color": BORDER, "border-bottom-width": "1px" });
  expect.soft(await style(page, ".m-notes li strong", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
  expect.soft(await style(page, ".m-notes li > div .one-muted", ["font-size", "line-height", "color"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED });
  expect.soft(await style(page, ".m-notes li .one-mono", ["font-size", "color"])).toEqual({ "font-size": "11px", color: MUTED });
  expect.soft(await style(page, ".m-dot", ["width", "height", "border-radius", "margin-top", "background-color"])).toEqual({ width: "10px", height: "10px", "border-radius": "50%", "margin-top": "6px", "background-color": "rgb(47, 138, 54)" });
  expect.soft(await style(page, ".m-dot-blue", ["background-color"])).toEqual({ "background-color": "rgb(21, 147, 195)" });
  expect.soft(await style(page, ".m-dot-amber", ["background-color"])).toEqual({ "background-color": "rgb(183, 121, 31)" });
  expect.soft(await style(page, ".m-notes-side", ["padding-top"])).toEqual({ "padding-top": "78px" });
  expect.soft(await style(page, ".m-side-card", ["padding-top", "padding-left", "border-radius", "box-shadow"])).toEqual({ "padding-top": "22px", "padding-left": "22px", "border-radius": "18px", "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  expect.soft(await style(page, ".m-side-card .one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".m-side-card .m-rows li", ["padding-top", "font-size", "border-bottom-width", "border-top-width", "border-bottom-color"])).toEqual({ "padding-top": "12px", "font-size": "13.5px", "border-bottom-width": "1px", "border-top-width": "0px", "border-bottom-color": BORDER });
  expect.soft(await style(page, ".m-side-card .one-badge", ["font-size", "padding-top", "padding-left", "border-radius", "letter-spacing"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", "letter-spacing": "0.33px" });
  await page.screenshot({ path: "docs/shots/13-built.png", fullPage: true });
});
