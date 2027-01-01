import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-10 to DSC-15: the built Super Admin Events pages against their canvas boards (computed styles at 1280px) and the screenshots for docs/shots.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = () => { const out = execSync("npx tsx e2e/ui-events-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }); return { token: out.match(/TOKEN:(\S+)/)![1]!, ep: out.match(/EP:(\d+)/)![1]!, ep20: out.match(/EP20:(\d+)/)![1]! }; };
let fx = { token: "", ep: "", ep20: "" };
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", GREEN = "rgb(47, 138, 54)", GREEN_TINT = "rgb(230, 243, 231)", WHITE = "rgb(255, 255, 255)", BG = "rgb(244, 247, 249)", BLUE = "rgb(21, 147, 195)", CHIP = "rgb(234, 240, 243)";
const BTN = { "font-size": "12.5px", "font-weight": "600", "letter-spacing": "normal", "border-radius": "999px", "padding-top": "11px", "padding-right": "20px", "padding-bottom": "11px", "padding-left": "20px", height: "41px" };
const BTN_KEYS = Object.keys(BTN);

test.beforeEach(async ({ page, context }) => {
  fx = fixture();
  await context.addCookies([{ name: "dos_session", value: fx.token, url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
});

test("DSC-10 Dashboard matches board 23 at 1280px", async ({ page }) => {
  await page.goto("/events");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  expect.soft(await style(page, ".sd-head h1", ["font-size", "font-weight", "letter-spacing", "color", "margin-top"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px", color: INK, "margin-top": "0px" });
  expect.soft(await style(page, ".sd-head", ["margin-bottom", "align-items"])).toEqual({ "margin-bottom": "18px", "align-items": "flex-end" });
  expect.soft(await style(page, ".sd-head .one-sub", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "13px", color: MUTED, "margin-top": "4px" });
  expect.soft(await style(page, ".sd-actions", ["column-gap"])).toEqual({ "column-gap": "10px" });
  expect.soft(await style(page, ".sd-actions .one-btn", [...BTN_KEYS, "background-color", "color", "border-top-color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK, "border-top-color": BORDER });
  expect.soft(await style(page, ".sd-actions .one-btn", [...BTN_KEYS, "background-color", "color"], 1)).toEqual({ ...BTN, "background-color": GREEN, color: WHITE });
  expect.soft(await style(page, ".sd-attn", ["margin-bottom"])).toEqual({ "margin-bottom": "14px" });
  expect.soft(await style(page, ".sd-attn .one-notice", ["background-color", "border-top-color", "border-radius", "padding-top", "padding-left", "column-gap"])).toEqual({ "background-color": "rgb(251, 241, 221)", "border-top-color": "rgba(183, 121, 31, 0.2)", "border-radius": "14px", "padding-top": "12px", "padding-left": "14px", "column-gap": "12px" });
  expect.soft(await style(page, ".sd-attn .one-notice b", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
  expect.soft(await style(page, ".sd-attn .one-notice span", ["font-size", "color", "line-height", "margin-top"])).toEqual({ "font-size": "13px", color: MUTED, "line-height": "18.85px", "margin-top": "2px" });
  expect.soft(await style(page, ".sd-tiles", ["column-gap", "margin-bottom"])).toEqual({ "column-gap": "14px", "margin-bottom": "16px" });
  expect.soft((await style(page, ".sd-tiles", ["grid-template-columns"]))["grid-template-columns"]!.split(" ").length).toBe(3); // three equal columns (board 23 has five; owner changed the tiles, DC-168)
  expect.soft(await page.locator(".sd-tile").count()).toBe(3); // Subscribers, Welcome messages and Mobile devices replaced by Total apps installed (DC-167, DC-168)
  expect.soft(await style(page, ".sd-tile", ["padding-top", "padding-left", "border-radius", "box-shadow", "border-top-color"])).toEqual({ "padding-top": "18px", "padding-left": "18px", "border-radius": "18px", "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px", "border-top-color": BORDER });
  expect.soft(await style(page, ".sd-tile .one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".sd-num", ["font-size", "font-weight", "margin-top"])).toEqual({ "font-size": "30px", "font-weight": "600", "margin-top": "2px" });
  expect.soft(await style(page, ".sd-card", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "22px", "padding-left": "22px", "border-radius": "18px" });
  expect.soft(await style(page, ".sd-card h2", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "600" });
  expect.soft(await style(page, ".sd-link", ["font-size", "font-weight", "color"])).toEqual({ "font-size": "13px", "font-weight": "600", color: GREEN });
  expect.soft(await style(page, ".sd-table", ["border-radius", "border-top-color", "overflow"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, overflow: "hidden" });
  expect.soft(await style(page, ".sd-th", ["padding-top", "padding-left", "column-gap", "background-color", "font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "column-gap": "12px", "background-color": BG, "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".sd-row:not(.sd-th)", ["padding-top", "padding-left", "font-size", "border-bottom-color", "column-gap"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "font-size": "13.5px", "border-bottom-color": BORDER, "column-gap": "12px" });
  expect.soft(await style(page, ".sd-row:not(.sd-th) .sd-sub", ["font-size", "color"])).toEqual({ "font-size": "12px", color: MUTED });
  expect.soft(await style(page, ".sd-row .one-badge-ok", ["font-size", "letter-spacing", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "11px", "letter-spacing": "0.33px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: GREEN, "background-color": GREEN_TINT });
  expect.soft(await style(page, ".sd-row .one-badge-muted", ["color", "background-color"])).toEqual({ color: MUTED, "background-color": CHIP });
  expect.soft(await style(page, ".sd-row-actions .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".sd-row-actions .one-btn-link", ["background-color", "color", "border-top-color", "font-size", "padding-top", "padding-left"])).toEqual({ "background-color": "rgba(0, 0, 0, 0)", color: BLUE, "border-top-color": "rgba(0, 0, 0, 0)", "font-size": "12.5px", "padding-top": "11px", "padding-left": "20px" });
  expect.soft(await style(page, ".sd-gap", ["height"])).toEqual({ height: "16px" });
  expect.soft(await style(page, ".sd-recent", ["padding-top", "font-size", "border-top-color"])).toEqual({ "padding-top": "9px", "font-size": "13.5px", "border-top-color": BORDER });
  expect.soft(await style(page, ".sd-card > .one-sub", ["margin-top", "margin-bottom"], 0)).toEqual({ "margin-top": "2px", "margin-bottom": "8px" });
  await page.screenshot({ path: "docs/shots/23-built.png", fullPage: true });
});

test("DSC-11 Past events and Filters popover match boards 25 and 25b at 1280px", async ({ page }) => {
  await page.goto("/events/past?archive=unarchived");
  await expect(page.getByRole("heading", { level: 1, name: "Past events" })).toBeVisible();
  expect.soft(await style(page, ".pe-head h1", ["font-size", "font-weight", "letter-spacing", "color"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px", color: INK });
  expect.soft(await style(page, ".pe-head", ["margin-bottom", "align-items"])).toEqual({ "margin-bottom": "18px", "align-items": "flex-end" });
  expect.soft(await style(page, ".pe-actions", ["column-gap"])).toEqual({ "column-gap": "10px" });
  expect.soft(await style(page, ".pe-actions .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".pe-actions .one-btn", [...BTN_KEYS, "background-color", "color"], 1)).toEqual({ ...BTN, "background-color": GREEN, color: WHITE });
  expect.soft(await style(page, ".pe-filters", ["column-gap", "margin-bottom"])).toEqual({ "column-gap": "10px", "margin-bottom": "14px" });
  expect.soft(await style(page, ".pe-search", ["font-size", "border-radius", "padding-top", "padding-left", "border-top-color", "background-color", "max-width"])).toEqual({ "font-size": "13.5px", "border-radius": "999px", "padding-top": "10px", "padding-left": "16px", "border-top-color": BORDER, "background-color": WHITE, "max-width": "420px" });
  expect.soft(await style(page, ".pe-filter-btn", ["font-size", "font-weight", "border-radius", "padding-top", "padding-left", "column-gap", "border-top-color"])).toEqual({ "font-size": "13px", "font-weight": "600", "border-radius": "999px", "padding-top": "9px", "padding-left": "16px", "column-gap": "8px", "border-top-color": BORDER });
  expect.soft(await style(page, ".pe-count", ["font-size", "padding-top", "padding-left", "border-radius", "background-color", "color"])).toEqual({ "font-size": "11px", "padding-top": "1px", "padding-left": "7px", "border-radius": "999px", "background-color": GREEN, color: WHITE });
  expect.soft(await style(page, ".pe-sort", ["font-size", "color"])).toEqual({ "font-size": "12.5px", color: MUTED });
  expect.soft(await style(page, ".pe-chips", ["column-gap", "margin-bottom", "margin-top"])).toEqual({ "column-gap": "8px", "margin-bottom": "14px", "margin-top": "-4px" });
  expect.soft(await style(page, ".pe-chip", ["font-size", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "12px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: GREEN, "background-color": GREEN_TINT });
  expect.soft(await style(page, ".pe-clear", ["font-size", "color", "padding-left"])).toEqual({ "font-size": "12px", color: MUTED, "padding-left": "6px" });
  expect.soft(await style(page, ".pe-table", ["border-radius", "border-top-color", "overflow"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, overflow: "hidden" });
  expect.soft(await style(page, ".pe-row.sd-th", ["padding-top", "padding-left", "column-gap", "background-color", "font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "column-gap": "12px", "background-color": BG, "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".pe-row:not(.sd-th)", ["padding-top", "padding-left", "font-size", "border-bottom-color", "column-gap"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "font-size": "13.5px", "border-bottom-color": BORDER, "column-gap": "12px" });
  expect.soft(await style(page, ".pe-row .sd-sub", ["font-size", "color"])).toEqual({ "font-size": "12px", color: MUTED });
  expect.soft(await style(page, ".pe-row .one-badge-ok", ["font-size", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: GREEN, "background-color": GREEN_TINT });
  expect.soft(await style(page, ".pe-row .one-badge-warn", ["color", "background-color"])).toEqual({ color: "rgb(183, 121, 31)", "background-color": "rgb(251, 241, 221)" });
  expect.soft(await style(page, ".pe-open .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".pe-more > summary", ["color", "font-weight", "padding-left"])).toEqual({ color: MUTED, "font-weight": "700", "padding-left": "6px" });
  expect.soft(await style(page, ".pe-foot", ["margin-top", "font-size", "color"])).toEqual({ "margin-top": "12px", "font-size": "12.5px", color: MUTED });
  await page.screenshot({ path: "docs/shots/25-built.png", fullPage: true });
  await page.locator(".pe-pop > summary").click();
  await expect(page.locator(".pe-panel")).toBeVisible();
  expect.soft(await style(page, ".pe-filter-btn", ["border-top-color", "background-color", "color"])).toEqual({ "border-top-color": GREEN, "background-color": GREEN_TINT, color: GREEN });
  expect.soft(await style(page, ".pe-panel", ["width", "border-radius", "padding-top", "padding-left", "box-shadow", "border-top-color"])).toEqual({ width: "640px", "border-radius": "16px", "padding-top": "18px", "padding-left": "18px", "box-shadow": "rgba(16, 34, 43, 0.12) 0px 14px 30px 0px", "border-top-color": BORDER });
  expect.soft(await style(page, ".pe-grid", ["grid-template-columns", "column-gap", "row-gap"])).toEqual({ "grid-template-columns": "313px 313px", "column-gap": "14px", "row-gap": "14px" });
  expect.soft(await style(page, ".pe-label", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px" });
  expect.soft(await style(page, ".pe-label span", ["color", "font-weight"])).toEqual({ color: MUTED, "font-weight": "400" });
  expect.soft(await style(page, ".pe-ctl", ["font-size", "border-radius", "padding-top", "padding-left", "border-top-color"])).toEqual({ "font-size": "14px", "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "border-top-color": BORDER });
  expect.soft(await style(page, ".pe-panel-actions", ["margin-top", "column-gap"])).toEqual({ "margin-top": "16px", "column-gap": "10px" });
  expect.soft(await style(page, ".pe-panel-actions .one-btn-link", ["color", "background-color"])).toEqual({ color: BLUE, "background-color": "rgba(0, 0, 0, 0)" });
  await page.screenshot({ path: "docs/shots/25b-built.png", fullPage: true });
});

test("DSC-12 Create event matches board 24 at 1280px", async ({ page }) => {
  await page.goto("/events/new");
  await expect(page.getByRole("heading", { level: 1, name: "Create event" })).toBeVisible();
  expect.soft(await style(page, ".cf-head h1", ["font-size", "font-weight", "letter-spacing", "color"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px", color: INK });
  expect.soft(await style(page, ".cf-head", ["margin-bottom"])).toEqual({ "margin-bottom": "18px" });
  expect.soft(await style(page, ".cf-stack", ["row-gap", "max-width"])).toEqual({ "row-gap": "18px", "max-width": "900px" });
  expect.soft(await style(page, ".cf-card", ["padding-top", "padding-left", "border-radius", "box-shadow", "border-top-color"])).toEqual({ "padding-top": "24px", "padding-left": "24px", "border-radius": "18px", "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px", "border-top-color": BORDER });
  expect.soft(await style(page, ".cf-card h2", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "600" });
  expect.soft(await style(page, ".cf-card > .one-sub", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "13px", color: MUTED, "margin-top": "2px" });
  expect.soft(await style(page, ".cf-body", ["margin-top", "row-gap"])).toEqual({ "margin-top": "16px", "row-gap": "16px" });
  expect.soft(await style(page, ".cf-grid-13", ["column-gap"])).toEqual({ "column-gap": "16px" });
  expect.soft(await style(page, ".cf-field label", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px" });
  expect.soft(await style(page, ".cf-req", ["color"])).toEqual({ color: "rgb(192, 57, 43)" });
  expect.soft(await style(page, ".cf-opt", ["color", "font-weight"])).toEqual({ color: MUTED, "font-weight": "400" });
  expect.soft(await style(page, "#title", ["font-size", "border-radius", "padding-top", "padding-left", "border-top-color", "background-color", "color"])).toEqual({ "font-size": "14px", "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "border-top-color": BORDER, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".cf-help", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "12px", color: MUTED, "margin-top": "5px" });
  expect.soft(await style(page, ".cf-modes", ["column-gap"])).toEqual({ "column-gap": "10px" });
  expect.soft(await style(page, ".cf-modes label", ["font-size", "letter-spacing", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "11px", "letter-spacing": "normal", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: GREEN, "background-color": GREEN_TINT });
  expect.soft(await style(page, ".cf-modes label", ["color", "background-color"], 1)).toEqual({ color: MUTED, "background-color": CHIP });
  expect.soft(await style(page, ".cf-grid3", ["column-gap"])).toEqual({ "column-gap": "16px" });
  expect.soft(await style(page, ".cf-add", ["column-gap", "align-items"])).toEqual({ "column-gap": "10px", "align-items": "flex-end" });
  expect.soft(await style(page, ".cf-add-btn", [...BTN_KEYS, "margin-bottom"])).toEqual({ ...BTN, "margin-bottom": "22px" });
  expect.soft(await style(page, ".cf-points legend", ["font-size", "font-weight"])).toEqual({ "font-size": "12.5px", "font-weight": "600" });
  expect.soft(await style(page, ".cf-point-input", ["font-size", "border-radius", "padding-top", "padding-left"])).toEqual({ "font-size": "13.5px", "border-radius": "12px", "padding-top": "10px", "padding-left": "14px" });
  expect.soft(await style(page, ".cf-cert", ["border-top-width", "border-top-color", "border-radius", "padding-top", "background-color"])).toEqual({ "border-top-width": "2px", "border-top-color": GREEN, "border-radius": "18px", "padding-top": "22px", "background-color": GREEN_TINT });
  expect.soft(await style(page, ".cf-cert-body", ["margin-top", "row-gap"])).toEqual({ "margin-top": "10px", "row-gap": "12px" });
  expect.soft(await style(page, ".cf-cert-line", ["font-size", "color"])).toEqual({ "font-size": "12.5px", color: MUTED });
  expect.soft(await style(page, ".cf-check", ["font-size", "color", "column-gap"])).toEqual({ "font-size": "13px", color: INK, "column-gap": "10px" });
  expect.soft(await style(page, ".cf-check input", ["width", "height", "border-top-width", "border-top-color", "border-radius", "margin-top"])).toEqual({ width: "16px", height: "16px", "border-top-width": "1px", "border-top-color": MUTED, "border-radius": "4px", "margin-top": "1px" });
  expect.soft(await style(page, ".cf-foot", ["column-gap"])).toEqual({ "column-gap": "10px" });
  expect.soft(await style(page, ".cf-foot .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": GREEN, color: WHITE });
  expect.soft(await style(page, ".cf-foot .one-btn", [...BTN_KEYS, "background-color", "color"], 1)).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  await page.screenshot({ path: "docs/shots/24-built.png", fullPage: true });
});

test("DSC-13 Attendees and its dialogs match boards 26 and 26b at 1280px", async ({ page }) => {
  await page.goto(`/events/${fx.ep}/roster`);
  await expect(page.getByRole("heading", { level: 1, name: /Attendees/ })).toBeVisible();
  expect.soft(await style(page, ".pe-head h1", ["font-size", "font-weight", "letter-spacing"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px" });
  expect.soft(await style(page, ".pe-actions", ["column-gap"])).toEqual({ "column-gap": "10px" });
  expect.soft(await style(page, ".pe-actions .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".pe-actions .one-btn", [...BTN_KEYS, "background-color", "color"], 1)).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".rs-note", ["font-size", "color", "margin-bottom"])).toEqual({ "font-size": "12px", color: MUTED, "margin-bottom": "12px" });
  expect.soft(await style(page, ".pe-search", ["font-size", "border-radius", "padding-top", "padding-left", "max-width"])).toEqual({ "font-size": "13.5px", "border-radius": "999px", "padding-top": "10px", "padding-left": "16px", "max-width": "420px" });
  expect.soft(await style(page, ".pe-table", ["border-radius", "border-top-color", "overflow"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, overflow: "hidden" });
  expect.soft(await style(page, ".rs-row.sd-th", ["padding-top", "padding-left", "column-gap", "background-color", "font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "column-gap": "12px", "background-color": BG, "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".rs-row:not(.sd-th)", ["padding-top", "padding-left", "font-size", "border-bottom-color", "column-gap"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "font-size": "13.5px", "border-bottom-color": BORDER, "column-gap": "12px" });
  expect.soft(await style(page, ".rs-row .sd-sub", ["font-size", "color"])).toEqual({ "font-size": "12px", color: MUTED });
  expect.soft(await style(page, ".rs-row .one-badge-ok", ["font-size", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: GREEN, "background-color": GREEN_TINT });
  expect.soft(await style(page, ".rs-row .one-badge-warn", ["color", "background-color"])).toEqual({ color: "rgb(183, 121, 31)", "background-color": "rgb(251, 241, 221)" });
  expect.soft(await style(page, ".rs-row .one-badge-danger", ["color", "background-color"])).toEqual({ color: "rgb(192, 57, 43)", "background-color": "rgb(251, 231, 228)" });
  expect.soft(await style(page, ".rs-act .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".rs-info .one-notice", ["border-radius", "padding-top", "padding-left", "background-color", "column-gap"])).toEqual({ "border-radius": "14px", "padding-top": "12px", "padding-left": "14px", "background-color": "rgb(227, 243, 250)", "column-gap": "12px" });
  expect.soft(await style(page, ".rs-info", ["margin-top"])).toEqual({ "margin-top": "12px" });
  await page.screenshot({ path: "docs/shots/26-built.png", fullPage: true });
  // Filters panel (board 26b)
  await page.locator(".pe-pop > summary").click();
  expect.soft(await style(page, ".rs-panel", ["padding-top", "padding-left", "border-radius", "box-shadow", "border-top-color"])).toEqual({ "padding-top": "22px", "padding-left": "22px", "border-radius": "18px", "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px", "border-top-color": BORDER });
  expect.soft(await style(page, ".rs-panel-title", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "16px", "font-weight": "600", "margin-bottom": "10px" });
  expect.soft(await style(page, ".rs-field .pe-ctl", ["border-radius", "padding-top", "padding-left", "font-size"])).toEqual({ "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px" });
  expect.soft(await style(page, ".rs-field", ["margin-bottom"])).toEqual({ "margin-bottom": "8px" });
  await page.screenshot({ path: "docs/shots/26b-filters-built.png", fullPage: true });
  await page.keyboard.press("Escape");
  // Remove confirmation
  await page.getByLabel(/More actions for Student A/).click();
  await page.getByRole("menuitem", { name: "Remove registration" }).click();
  await expect(page.getByRole("dialog", { name: "Remove attendee registration?" })).toBeVisible();
  expect.soft(await style(page, ".dc-btns .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": GREEN, color: WHITE });
  expect.soft(await style(page, ".dc-btns .one-btn", [...BTN_KEYS, "background-color", "color"], 1)).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  await page.screenshot({ path: "docs/shots/26b-remove-built.png", fullPage: true });
});

test("DSC-14 Attendance, Adjust, tabs, Sync and Import match boards 27 to 27d at 1280px", async ({ page }) => {
  await page.goto(`/events/${fx.ep20}/attendance`);
  await expect(page.getByRole("heading", { level: 1, name: /Attendance/ })).toBeVisible();
  expect.soft(await style(page, ".pe-head h1", ["font-size", "font-weight", "letter-spacing"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px" });
  expect.soft(await style(page, ".pe-actions .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": GREEN, color: WHITE });
  expect.soft(await style(page, ".pe-actions .one-btn", [...BTN_KEYS, "background-color", "color"], 1)).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".at-tiles", ["column-gap", "margin-bottom"])).toEqual({ "column-gap": "12px", "margin-bottom": "16px" });
  expect.soft(await style(page, ".at-tile", ["padding-top", "padding-left", "border-radius", "border-top-color"])).toEqual({ "padding-top": "16px", "padding-left": "16px", "border-radius": "18px", "border-top-color": BORDER });
  expect.soft(await style(page, ".at-tile .one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".at-num", ["font-size", "font-weight", "margin-top"])).toEqual({ "font-size": "24px", "font-weight": "600", "margin-top": "2px" });
  expect.soft(await style(page, ".at-tabs", ["column-gap", "border-bottom-color", "margin-bottom"])).toEqual({ "column-gap": "22px", "border-bottom-color": BORDER, "margin-bottom": "16px" });
  expect.soft(await style(page, ".at-tab", ["padding-top", "padding-left", "font-size", "font-weight", "color", "border-bottom-width"])).toEqual({ "padding-top": "10px", "padding-left": "2px", "font-size": "13.5px", "font-weight": "600", color: GREEN, "border-bottom-width": "2px" });
  expect.soft(await style(page, ".at-tab", ["font-weight", "color"], 1)).toEqual({ "font-weight": "500", color: MUTED });
  expect.soft(await style(page, ".at-row.sd-th", ["padding-top", "padding-left", "column-gap", "background-color", "font-size", "letter-spacing", "color"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "column-gap": "12px", "background-color": BG, "font-size": "11px", "letter-spacing": "0.88px", color: MUTED });
  expect.soft(await style(page, ".at-row:not(.sd-th)", ["padding-top", "padding-left", "font-size", "border-bottom-color", "column-gap"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "font-size": "13.5px", "border-bottom-color": BORDER, "column-gap": "12px" });
  expect.soft(await style(page, ".at-row .one-badge-ok", ["font-size", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: GREEN, "background-color": GREEN_TINT });
  expect.soft(await style(page, ".at-row .one-badge-warn", ["color", "background-color"])).toEqual({ color: "rgb(183, 121, 31)", "background-color": "rgb(251, 241, 221)" });
  expect.soft(await style(page, ".at-row .one-badge-danger", ["color", "background-color"])).toEqual({ color: "rgb(192, 57, 43)", "background-color": "rgb(251, 231, 228)" });
  expect.soft(await style(page, ".at-row .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect(await page.locator(".at-row:not(.sd-th)").count()).toBe(5);
  await page.screenshot({ path: "docs/shots/27-built.png", fullPage: true });
  // Adjust (board 27b)
  await page.getByRole("button", { name: "Adjust" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect.soft(await style(page, ".dc-card", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "26px", "padding-left": "26px", "border-radius": "18px" });
  expect.soft(await style(page, ".dc-title", ["font-size", "font-weight"])).toEqual({ "font-size": "18px", "font-weight": "600" });
  expect.soft(await style(page, ".dc-sub", ["font-size", "color", "margin-top", "margin-bottom"])).toEqual({ "font-size": "13px", color: MUTED, "margin-top": "4px", "margin-bottom": "14px" });
  expect.soft(await style(page, ".dc-card .cf-input", ["border-radius", "padding-top", "padding-left", "font-size"])).toEqual({ "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px" });
  expect.soft(await style(page, ".dc-btns .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": "rgb(238, 242, 244)", color: "rgb(107, 123, 132)" }); // off until a reason is typed
  await page.getByLabel(/^Reason/).fill("Joined from a second device");
  expect.soft(await style(page, ".dc-btns .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": GREEN, color: WHITE });
  await page.screenshot({ path: "docs/shots/27b-built.png", fullPage: true });
  await page.keyboard.press("Escape");
  // Sync and Import (board 27d)
  await page.getByRole("button", { name: "Sync from Zoom" }).click();
  await expect(page.getByRole("dialog", { name: "Sync from Zoom" })).toBeVisible();
  expect.soft(await style(page, ".dc-card", ["padding-top", "padding-left"])).toEqual({ "padding-top": "24px", "padding-left": "24px" });
  await page.screenshot({ path: "docs/shots/27d-sync-built.png", fullPage: true });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Import report" }).click();
  await expect(page.getByRole("dialog", { name: "Import a past attendance report" })).toBeVisible();
  expect.soft(await style(page, ".dc-title", ["font-size", "font-weight"])).toEqual({ "font-size": "18px", "font-weight": "600" });
  await page.screenshot({ path: "docs/shots/27d-import-built.png", fullPage: true });
  await page.keyboard.press("Escape");
  // Needs review, Duplicates, Audit history (board 27c)
  await page.getByRole("link", { name: /^Needs review/ }).click();
  await expect(page.getByText("Kavya R (Zoom)")).toBeVisible();
  expect.soft(await style(page, ".at-card", ["padding-top", "padding-left", "border-radius", "margin-bottom"])).toEqual({ "padding-top": "22px", "padding-left": "22px", "border-radius": "18px", "margin-bottom": "12px" });
  expect.soft(await style(page, ".at-card .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  await page.getByRole("button", { name: "Link / combine time" }).first().click();
  await expect(page.getByPlaceholder("Search registrations by name or email")).toBeVisible();
  await page.screenshot({ path: "docs/shots/27c-review-built.png", fullPage: true });
  await page.getByRole("link", { name: /^Duplicates/ }).click();
  await expect(page.getByText(/original record: Student A/)).toBeVisible();
  expect.soft(await style(page, ".at-card", ["padding-top", "padding-left"])).toEqual({ "padding-top": "20px", "padding-left": "20px" });
  await page.screenshot({ path: "docs/shots/27c-duplicates-built.png", fullPage: true });
  await page.getByRole("link", { name: /^Audit history/ }).click();
  await expect(page.getByText(/Zoom sync/)).toBeVisible();
  expect.soft(await style(page, ".at-audit", ["font-size", "line-height"])).toEqual({ "font-size": "13.5px", "line-height": "25.65px" });
  await page.screenshot({ path: "docs/shots/27c-audit-built.png", fullPage: true });
});

test.describe("signed out", () => {
  test("DSC-15 Super Admin sign-in and its Unknown account state match board 22 at 1280px", async ({ page, context }) => {
    await context.clearCookies();
    await page.goto("/ops/sign-in");
    await expect(page.getByText("Super Admin sign-in")).toBeVisible();
    expect.soft(await style(page, "form.one-card", ["padding-top", "padding-left", "border-radius", "border-top-color", "width"])).toEqual({ "padding-top": "32px", "padding-left": "32px", "border-radius": "18px", "border-top-color": BORDER, width: "470px" });
    expect.soft(await style(page, "form .one-badge", ["font-size", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: MUTED, "background-color": CHIP });
    expect.soft(await style(page, "form .one-title", ["font-size", "font-weight"])).toEqual({ "font-size": "24px", "font-weight": "600" });
    expect.soft(await style(page, "form .one-sub", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "13px", color: MUTED, "margin-top": "4px" });
    expect.soft(await style(page, "form .one-stack", ["row-gap", "margin-top"])).toEqual({ "row-gap": "16px", "margin-top": "18px" });
    expect.soft(await style(page, "form label", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px" });
    expect.soft(await style(page, "form .one-input", ["border-radius", "padding-top", "padding-left", "font-size", "border-top-color"])).toEqual({ "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px", "border-top-color": BORDER });
    await page.getByLabel(/Username/).fill("nobody@example.test");
    await page.getByLabel(/Password/).fill("not-a-real-password");
    expect.soft(await style(page, "form .one-btn", [...BTN_KEYS, "background-color", "color", "width"])).toEqual({ ...BTN, "background-color": GREEN, color: WHITE, width: "404px" });
    await page.screenshot({ path: "docs/shots/22-built.png", fullPage: true });
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Unknown account")).toBeVisible();
    expect.soft(await style(page, ".one-notice-danger", ["border-radius", "padding-top", "padding-left", "background-color", "column-gap"])).toEqual({ "border-radius": "14px", "padding-top": "12px", "padding-left": "14px", "background-color": "rgb(251, 231, 228)", "column-gap": "12px" });
    expect.soft(await style(page, ".one-notice-danger .one-notice-icon", ["width", "height", "border-radius", "background-color", "font-size"])).toEqual({ width: "22px", height: "22px", "border-radius": "50%", "background-color": "rgb(192, 57, 43)", "font-size": "13px" });
    expect.soft(await style(page, ".one-notice-danger b", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
    expect.soft(await style(page, ".one-notice-danger span:not(.one-notice-icon)", ["font-size", "color", "margin-top", "line-height"])).toEqual({ "font-size": "13px", color: MUTED, "margin-top": "2px", "line-height": "18.85px" });
    await page.screenshot({ path: "docs/shots/22-error-built.png", fullPage: true });
  });
});

test("DSC-16 Issue certificates matches board 28 at 1280px", async ({ page }) => {
  await page.goto(`/platform/certificates/${fx.ep20}?tab=waiting`);
  await expect(page.getByRole("heading", { level: 1, name: "Issue certificates" })).toBeVisible();
  expect.soft(await style(page, ".ic-page h1", ["font-size", "font-weight", "letter-spacing", "margin-top"])).toEqual({ "font-size": "32px", "font-weight": "600", "letter-spacing": "-0.8px", "margin-top": "0px" });
  expect.soft(await style(page, ".ic-page > .one-sub", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "13px", color: MUTED, "margin-top": "6px" });
  expect.soft(await style(page, ".ic-gap", ["height"])).toEqual({ height: "18px" });
  expect.soft(await style(page, ".pe-table", ["border-radius", "border-top-color", "overflow"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, overflow: "hidden" });
  expect.soft(await style(page, ".ic-row.sd-th", ["padding-top", "padding-left", "column-gap", "background-color", "font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "column-gap": "12px", "background-color": BG, "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".ic-row:not(.sd-th)", ["padding-top", "padding-left", "font-size", "border-bottom-color", "column-gap"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "font-size": "13.5px", "border-bottom-color": BORDER, "column-gap": "12px" });
  expect.soft(await style(page, ".ic-row .one-badge-ok", ["font-size", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: GREEN, "background-color": GREEN_TINT });
  expect.soft(await style(page, ".ic-row .one-badge-warn", ["color", "background-color"])).toEqual({ color: "rgb(183, 121, 31)", "background-color": "rgb(251, 241, 221)" });
  expect.soft(await style(page, ".ic-actions", ["margin-top", "column-gap"])).toEqual({ "margin-top": "18px", "column-gap": "10px" });
  expect.soft(await style(page, ".ic-actions .one-btn", [...BTN_KEYS, "background-color", "color"], 1)).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".ic-note", ["margin-top", "border-radius", "padding-top", "padding-left", "background-color", "column-gap"])).toEqual({ "margin-top": "16px", "border-radius": "14px", "padding-top": "12px", "padding-left": "14px", "background-color": "rgb(251, 241, 221)", "column-gap": "12px" });
  expect.soft(await style(page, ".ic-note .one-notice-icon", ["width", "height", "background-color"])).toEqual({ width: "22px", height: "22px", "background-color": "rgb(183, 121, 31)" });
  expect.soft(await style(page, ".ic-note b", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
  await page.screenshot({ path: "docs/shots/28-built.png", fullPage: true });
  await page.goto(`/platform/certificates/${fx.ep20}?tab=not_eligible`); // DC-383: absent and partial are their own group
  expect.soft(await style(page, ".ic-row .one-badge-danger", ["color", "background-color"])).toEqual({ color: "rgb(192, 57, 43)", "background-color": "rgb(251, 231, 228)" });
  await expect(page.locator(".ic-row .sd-sub").first()).toHaveCSS("color", MUTED); // retries while the fresh page settles
  await expect(page.locator(".ic-row .sd-sub").first()).toHaveCSS("font-size", "12px");
});

test("DSC-16b the certificate lists have the shared pager (DC-380)", async ({ page }) => {
  await page.goto("/platform/certificates");
  await expect(page.getByRole("navigation", { name: "Pages" })).toContainText("Showing 1–");
  await page.goto(`/platform/certificates/${fx.ep20}?tab=not_eligible`);
  const pager = page.getByRole("navigation", { name: "Pages" });
  await expect(pager).toContainText("Per page");
  await expect(pager).toContainText("Showing 1–");
  await page.screenshot({ path: "docs/shots/28-pager-built.png", fullPage: true });
});

test("DSC-16c Change name or revoke opens as a full-width panel (DC-382)", async ({ page, context }) => {
  process.env.UI_CERT_MEMBER = "1";
  try { fx = fixture(); } finally { delete process.env.UI_CERT_MEMBER; }
  await context.addCookies([{ name: "dos_session", value: fx.token, url: "http://localhost:3100" }]);
  await page.goto(`/platform/certificates/${fx.ep20}`);
  await page.getByText("Change name or revoke").click();
  const row = await page.locator(".ic-row:not(.sd-th)").first().boundingBox();
  const panel = await page.locator(".ic-row details[open]").boundingBox();
  expect(panel!.width).toBeGreaterThan(row!.width - 40);
  const field = await page.locator(".ic-reason .one-input").first().boundingBox();
  const button = page.locator(".ic-reason .one-btn").first();
  const b = await button.boundingBox();
  expect(Math.abs(b!.y + b!.height - (field!.y + field!.height))).toBeLessThan(4); // the button lines up with its fields
  expect(b!.height).toBeLessThan(50); // one line, not a circle
  expect.soft(await style(page, ".ic-reason", ["column-gap", "margin-top"])).toEqual({ "column-gap": "12px", "margin-top": "12px" });
  await page.screenshot({ path: "docs/shots/28-rename-built.png" });
});

test("DSC-16d the certificate list is grouped (DC-383)", async ({ page }) => {
  await page.goto(`/platform/certificates/${fx.ep20}`);
  const tabs = page.getByRole("navigation", { name: "Certificate groups" });
  await expect(tabs.getByRole("link")).toHaveText(["Ready to issue (0)", "Waiting on student (1)", "Issued (0)", "Not eligible (4)"]);
  await expect(page.getByText("Nobody in this group.")).toBeVisible();
  await tabs.getByRole("link", { name: "Not eligible (4)" }).click();
  await expect(page.locator(".ic-row:not(.sd-th)")).toHaveCount(4);
  await expect(page.getByRole("navigation", { name: "Pages" })).toContainText("Showing 1–4 of 4");
  await page.screenshot({ path: "docs/shots/28-tabs-built.png" });
});

test("DSC-16e on a narrower window the admin search and name stay beside the logo (DC-385)", async ({ page }) => {
  for (const width of [996, 800]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/platform/certificates/${fx.ep20}`);
    const brand = (await page.locator(".ops-header .one-brand").boundingBox())!;
    const right = (await page.locator(".ops-header .ops-right").boundingBox())!;
    const modules = (await page.locator(".ops-header .ops-modules").boundingBox())!;
    expect(Math.abs(right.y + right.height / 2 - (brand.y + brand.height / 2))).toBeLessThan(4);
    expect(right.x + right.width).toBeGreaterThan(width - 36);
    expect(modules.y).toBeGreaterThanOrEqual(right.y + right.height);
    await page.screenshot({ path: `docs/shots/admin-header-${width}-built.png`, clip: { x: 0, y: 0, width, height: 130 } });
  }
});
