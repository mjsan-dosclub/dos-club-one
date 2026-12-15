import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSH-01: the built Super Admin Hackathons pages against boards 60 and 61 (Super Admin values: the boards win, DC-129), at 1280px.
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
const GREEN_WASH = "rgb(230, 243, 231)";
const GREEN_INK = "rgb(38, 117, 46)"; // darker menu green (OQ-220, DC-234)
const BTN = ["font-size", "font-weight", "letter-spacing", "text-transform", "border-radius", "padding-left", "padding-right"];

async function shell(page: Page) {
  // header, sidebar, page title block: the same on every Super Admin page
  expect.soft(await style(page, ".ops-header", ["padding-top", "padding-left", "border-bottom-color"])).toEqual({ "padding-top": "10px", "padding-left": "28px", "border-bottom-color": BORDER });
  expect.soft(await style(page, ".ops-header .one-brand img", ["height"])).toEqual({ height: "30px" });
  expect.soft(await style(page, ".ops-module", ["padding-top", "padding-left", "font-size", "font-weight", "color", "border-radius"])).toEqual({ "padding-top": "8px", "padding-left": "16px", "font-size": "13px", "font-weight": "500", color: MUTED, "border-radius": "999px" });
  expect.soft(await style(page, ".ops-module-active", ["font-weight", "color", "background-color"])).toEqual({ "font-weight": "600", color: GREEN_INK, "background-color": GREEN_WASH });
  expect.soft(await style(page, ".ops-aside", ["width", "padding-top", "padding-left", "border-right-color"])).toEqual({ width: "228px", "padding-top": "6px", "padding-left": "14px", "border-right-color": BORDER });
  expect.soft(await style(page, ".ops-group", ["font-size", "letter-spacing", "text-transform", "color", "margin-top"])).toEqual({ "font-size": "10.5px", "letter-spacing": "1.26px", "text-transform": "uppercase", color: MUTED, "margin-top": "16px" });
  expect.soft(await style(page, ".ops-item:not(.ops-item-active)", ["padding-top", "padding-left", "border-radius", "font-size", "font-weight", "color"])).toEqual({ "padding-top": "8px", "padding-left": "12px", "border-radius": "10px", "font-size": "13.5px", "font-weight": "500", color: INK });
  expect.soft(await style(page, ".ops-item-active", ["font-weight", "color", "background-color"])).toEqual({ "font-weight": "600", color: GREEN_INK, "background-color": GREEN_WASH });
  expect.soft(await style(page, ".ops-main", ["padding-top", "padding-left"])).toEqual({ "padding-top": "26px", "padding-left": "34px" });
  expect.soft(await style(page, ".ops-pagehead h1, .ops-main > header .page-title", ["font-size", "font-weight", "letter-spacing", "margin-top", "color"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px", "margin-top": "0px", color: INK });
  expect.soft(await style(page, ".ops-pagehead", ["margin-bottom", "align-items"])).toEqual({ "margin-bottom": "18px", "align-items": "flex-end" });
  expect.soft(await style(page, ".ops-pagehead .one-btn", [...BTN, "text-transform"])).toMatchObject({ "font-size": "12.5px", "font-weight": "600", "letter-spacing": "normal", "text-transform": "none", "border-radius": "999px", "padding-left": "20px", "padding-right": "20px" });
}

test("DSH-01 Super Admin Hackathons overview and list match boards 60 and 61 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: token(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1000 });

  // ---- board 60: overview ----
  await page.goto("/hackathons");
  await expect(page.getByRole("heading", { level: 1, name: "Hackathons overview" })).toBeVisible();
  await shell(page);
  expect.soft(await style(page, ".hk-stats", ["column-gap", "margin-bottom", "display"])).toMatchObject({ "column-gap": "14px", "margin-bottom": "16px" });
  expect.soft(await style(page, ".hk-stats .one-card", ["padding-top", "padding-left", "border-radius", "box-shadow"])).toEqual({ "padding-top": "18px", "padding-left": "18px", "border-radius": "18px", "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  expect.soft(await style(page, ".hk-stats .dash-k", ["font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".hk-stats .ev-num", ["font-size", "font-weight", "margin-top"])).toEqual({ "font-size": "30px", "font-weight": "600", "margin-top": "2px" });
  expect.soft(await style(page, ".hk-two", ["column-gap"])).toEqual({ "column-gap": "16px" });
  expect.soft(await style(page, ".hk-two .one-card", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "22px", "padding-left": "22px", "border-radius": "18px" });
  expect.soft(await style(page, ".hk-two h3", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "16px", "font-weight": "600", "margin-bottom": "10px" });
  expect.soft(await style(page, ".hk-bar > div:first-child", ["font-size", "justify-content"])).toEqual({ "font-size": "13px", "justify-content": "space-between" });
  expect.soft(await style(page, ".hk-bar .one-bar", ["height", "border-radius", "background-color", "margin-top"])).toEqual({ height: "6px", "border-radius": "99px", "background-color": "rgb(234, 240, 243)", "margin-top": "4px" });
  await page.screenshot({ path: "docs/shots/60-built.png", fullPage: true });

  // ---- board 61: approved events list ----
  await page.goto("/hackathons/events");
  await expect(page.getByRole("heading", { level: 1, name: "Hackathons" })).toBeVisible();
  await shell(page);
  expect.soft(await style(page, ".hk-tabs", ["column-gap", "border-bottom-color", "margin-bottom"])).toEqual({ "column-gap": "22px", "border-bottom-color": BORDER, "margin-bottom": "16px" });
  expect.soft(await style(page, ".hk-tab-on", ["padding-top", "padding-left", "font-size", "font-weight", "color", "border-bottom-width", "border-bottom-color", "margin-bottom"])).toEqual({ "padding-top": "10px", "padding-left": "2px", "font-size": "13.5px", "font-weight": "600", color: GREEN, "border-bottom-width": "2px", "border-bottom-color": GREEN, "margin-bottom": "-1px" });
  expect.soft(await style(page, ".hk-tabs a:not(.hk-tab-on)", ["padding-top", "font-size", "font-weight", "color"])).toEqual({ "padding-top": "10px", "font-size": "13.5px", "font-weight": "500", color: MUTED });
  expect.soft(await style(page, ".dt", ["border-radius", "border-top-color", "background-color"])).toMatchObject({ "border-radius": "16px", "border-top-color": BORDER, "background-color": "rgb(255, 255, 255)" });
  expect.soft(await style(page, ".dt-head", ["padding-top", "padding-left", "background-color", "column-gap", "font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "background-color": "rgb(244, 247, 249)", "column-gap": "12px", "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".fl-search .one-input", ["border-radius", "padding-top", "padding-left", "font-size", "background-color", "border-top-color"])).toEqual({ "border-radius": "999px", "padding-top": "10px", "padding-left": "16px", "font-size": "13.5px", "background-color": "rgb(255, 255, 255)", "border-top-color": BORDER });
  await page.screenshot({ path: "docs/shots/61-built.png", fullPage: true });
});
