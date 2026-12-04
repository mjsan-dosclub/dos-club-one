import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSM-01: the built Masters list and Degree links pages against boards 82 and 83 (the boards win, DC-129), at 1280px.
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
const WASH = "rgb(230, 243, 231)";

test("DSM-01 Masters list and Degree links match boards 82 and 83 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: token(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1000 });

  // ---- board 82: list ----
  await page.goto("/masters/institutions");
  await expect(page.getByRole("heading", { level: 1, name: "Masters" })).toBeVisible();
  await expect(page.locator(".ms-row[data-testid=master-row]").first()).toBeVisible();
  expect.soft(await style(page, ".ms-head h1", ["font-size", "font-weight", "letter-spacing"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px" });
  expect.soft(await style(page, ".ms-head p", ["font-size", "line-height", "margin-bottom", "color"])).toEqual({ "font-size": "13px", "line-height": "19.5px", "margin-bottom": "16px", color: MUTED });
  expect.soft(await style(page, ".ms-cards", ["column-gap", "margin-bottom"])).toMatchObject({ "column-gap": "12px", "margin-bottom": "12px" });
  expect.soft(await style(page, ".ms-card:not(.ms-card-on)", ["border-radius", "padding-top", "padding-left", "box-shadow", "border-top-color", "background-color"])).toEqual({ "border-radius": "16px", "padding-top": "14px", "padding-left": "16px", "box-shadow": "none", "border-top-color": BORDER, "background-color": "rgb(255, 255, 255)" });
  expect.soft(await style(page, ".ms-card:not(.ms-card-on) .ms-card-name", ["font-size", "font-weight", "color"])).toEqual({ "font-size": "13px", "font-weight": "500", color: INK });
  expect.soft(await style(page, ".ms-card-on", ["border-top-color", "background-color"])).toEqual({ "border-top-color": GREEN, "background-color": "rgb(255, 255, 255)" });
  expect.soft((await style(page, ".ms-card-on", ["box-shadow"]))["box-shadow"]).toContain("0px 0px 0px 3px");
  expect.soft(await style(page, ".ms-card-on .ms-card-name", ["font-size", "font-weight", "color"])).toEqual({ "font-size": "13px", "font-weight": "600", color: GREEN });
  expect.soft(await style(page, ".ms-card b", ["font-size", "font-weight", "margin-top"])).toEqual({ "font-size": "24px", "font-weight": "600", "margin-top": "4px" });
  expect.soft(await style(page, ".ms-card-sub", ["font-family", "font-size", "margin-top", "color"])).toMatchObject({ "font-size": "11px", "margin-top": "2px", color: MUTED });
  expect.soft(await style(page, ".ms-linkcard", ["padding-top", "padding-left", "border-radius", "margin-bottom", "box-shadow"])).toEqual({ "padding-top": "14px", "padding-left": "14px", "border-radius": "18px", "margin-bottom": "20px", "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  expect.soft(await style(page, ".ms-linkcard b", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
  expect.soft(await style(page, ".ms-linkcard p", ["font-size", "line-height"])).toEqual({ "font-size": "12.5px", "line-height": "18.75px" });
  expect.soft(await style(page, ".ms-bar h2", ["font-size", "font-weight", "margin-bottom"])).toMatchObject({ "font-size": "20px", "font-weight": "600" });
  expect.soft(await style(page, ".ms-bar .ms-search", ["border-radius", "padding-top", "padding-left", "font-size", "background-color"])).toEqual({ "border-radius": "999px", "padding-top": "10px", "padding-left": "16px", "font-size": "13px", "background-color": "rgb(255, 255, 255)" });
  expect.soft(await style(page, ".ms-bar", ["column-gap", "margin-bottom"])).toMatchObject({ "column-gap": "12px", "margin-bottom": "14px" });
  expect.soft(await style(page, ".ms-check", ["font-size", "column-gap", "color"])).toEqual({ "font-size": "13.5px", "column-gap": "10px", color: INK });
  expect.soft(await style(page, ".ms-table", ["border-radius", "padding-top", "overflow-x"])).toEqual({ "border-radius": "18px", "padding-top": "0px", "overflow-x": "hidden" });
  expect.soft(await style(page, ".ms-th", ["padding-top", "padding-left", "column-gap", "background-color", "font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "padding-top": "12px", "padding-left": "18px", "column-gap": "12px", "background-color": "rgb(244, 247, 249)", "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".ms-row[data-testid=master-row]", ["padding-top", "padding-left", "font-size", "border-bottom-color"])).toEqual({ "padding-top": "13px", "padding-left": "18px", "font-size": "13px", "border-bottom-color": BORDER });
  expect.soft(await style(page, ".ms-actions .ms-edit", ["font-size", "font-weight", "color", "border-top-width", "background-color"])).toEqual({ "font-size": "12.5px", "font-weight": "600", color: GREEN, "border-top-width": "0px", "background-color": "rgba(0, 0, 0, 0)" });
  expect.soft(await style(page, ".ms-actions", ["column-gap"])).toEqual({ "column-gap": "14px" });
  expect.soft(await style(page, ".ms-pill-on", ["font-size", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toMatchObject({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: GREEN, "background-color": WASH });
  await page.screenshot({ path: "docs/shots/82-built.png", fullPage: true });

  // ---- board 83: degree links ----
  await page.goto("/masters/degree-links");
  await expect(page.locator(".ms-tabs")).toBeVisible();
  expect.soft(await style(page, ".ms-tabs", ["column-gap", "margin-bottom"])).toEqual({ "column-gap": "8px", "margin-bottom": "16px" });
  expect.soft(await style(page, ".ms-tabs a:not(.ms-tab-on)", ["padding-top", "padding-left", "border-radius", "font-size", "font-weight", "color", "background-color", "border-top-color"])).toEqual({ "padding-top": "9px", "padding-left": "16px", "border-radius": "999px", "font-size": "13px", "font-weight": "500", color: INK, "background-color": "rgb(255, 255, 255)", "border-top-color": BORDER });
  expect.soft(await style(page, ".ms-tab-on", ["font-weight", "color", "background-color"])).toEqual({ "font-weight": "600", color: GREEN, "background-color": WASH });
  await page.screenshot({ path: "docs/shots/83-built.png", fullPage: true });
});
