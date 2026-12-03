import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSH-02: the built Super Admin add, review, library and templates pages against boards 61b, 62, 63 and 63b (the boards win, DC-129), at 1280px.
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

async function fields(page: Page, scope: string) {
  expect.soft(await style(page, `${scope} .one-field label`, ["font-size", "font-weight", "margin-bottom", "color"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px", color: INK });
  expect.soft(Math.round((await page.locator(`${scope} input.one-input[type=text], ${scope} input.one-input:not([type])`).first().boundingBox())!.height)).toBe(44);
  expect.soft(await style(page, `${scope} .one-input`, ["border-radius", "padding-top", "padding-left", "font-size", "background-color", "border-top-color"])).toEqual({ "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px", "background-color": "rgb(255, 255, 255)", "border-top-color": BORDER });
}

test("DSH-02 Super Admin add, review, library and templates match boards 61b, 62, 63, 63b at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: token(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1000 });

  // ---- board 62: add ----
  await page.goto("/hackathons/events/new");
  await expect(page.getByRole("heading", { level: 1, name: "Add hackathon manually" })).toBeVisible();
  expect.soft(await style(page, ".hk-add", ["column-gap", "grid-template-columns"])).toMatchObject({ "column-gap": "20px" });
  expect.soft(await style(page, ".hk-add > .one-card", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "26px", "padding-left": "26px", "border-radius": "18px" });
  expect.soft(await style(page, ".hk-add .hk-side", ["padding-top", "padding-left"])).toEqual({ "padding-top": "22px", "padding-left": "22px" });
  expect.soft(await style(page, ".hk-inner", ["row-gap"])).toEqual({ "row-gap": "14px" });
  expect.soft(await style(page, ".hk-two", ["column-gap"])).toMatchObject({ "column-gap": "14px" });
  await fields(page, ".hk-add");
  expect.soft(await style(page, ".hk-set legend", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
  expect.soft(await style(page, ".hk-set > .one-help", ["font-size", "line-height", "color"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED });
  expect.soft(await style(page, ".hk-form .one-check", ["font-size", "color", "column-gap"])).toEqual({ "font-size": "13px", color: INK, "column-gap": "10px" });
  expect.soft(await style(page, ".hk-form .one-check input", ["width", "height"])).toEqual({ width: "16px", height: "16px" });
  expect.soft(await style(page, ".hk-actions .one-btn", ["font-size", "font-weight", "letter-spacing", "border-radius", "padding-left", "height"])).toMatchObject({ "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-left": "20px" });
  expect.soft(await style(page, ".hk-actions", ["column-gap"])).toEqual({ "column-gap": "10px" });
  await page.screenshot({ path: "docs/shots/62-built.png", fullPage: true });

  // ---- board 61b: review ----
  await page.goto("/hackathons/events?tab=review");
  await expect(page.locator(".hk-review")).toBeVisible();
  expect.soft(await style(page, ".hk-review", ["column-gap", "grid-template-columns"])).toMatchObject({ "column-gap": "20px" });
  expect.soft(await style(page, ".hk-q", ["padding-top", "padding-left", "border-radius", "margin-bottom"])).toEqual({ "padding-top": "12px", "padding-left": "14px", "border-radius": "14px", "margin-bottom": "8px" });
  expect.soft(await style(page, ".hk-detail", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "26px", "padding-left": "26px", "border-radius": "18px" });
  expect.soft(await style(page, ".hk-detail .one-notice", ["padding-top", "padding-left", "border-radius", "column-gap"])).toEqual({ "padding-top": "12px", "padding-left": "14px", "border-radius": "14px", "column-gap": "12px" });
  expect.soft(await style(page, ".hk-detail .one-notice-icon", ["width", "height", "border-radius", "font-size", "font-weight", "display"])).toEqual({ width: "22px", height: "22px", "border-radius": "50%", "font-size": "13px", "font-weight": "700", display: "flex" });
  await fields(page, ".hk-detail");
  await page.screenshot({ path: "docs/shots/61b-built.png", fullPage: true });

  // ---- board 63: library ----
  await page.goto("/hackathons/library");
  await expect(page.getByRole("heading", { level: 1, name: "Member knowledge library" })).toBeVisible();
  expect.soft(await style(page, ".lb-grid", ["column-gap"])).toEqual({ "column-gap": "20px" });
  expect.soft(await style(page, ".lb-grid .one-card", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "24px", "padding-left": "24px", "border-radius": "18px" });
  expect.soft(await style(page, ".lb-grid h2", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "600" });
  expect.soft(await style(page, ".lb-form", ["row-gap"])).toEqual({ "row-gap": "14px" });
  await fields(page, ".lb-form");
  expect.soft(await style(page, ".lb-use", ["padding-top", "column-gap", "border-top-color"])).toEqual({ "padding-top": "11px", "column-gap": "12px", "border-top-color": BORDER });
  expect.soft(await style(page, ".lb-use b", ["font-size", "font-weight"])).toEqual({ "font-size": "13.5px", "font-weight": "600" });
  expect.soft(await style(page, ".lb-types", ["column-gap", "row-gap"])).toEqual({ "column-gap": "10px", "row-gap": "10px" });
  expect.soft(await style(page, ".lb-types li", ["padding-top", "border-radius", "font-size", "color"])).toEqual({ "padding-top": "12px", "border-radius": "12px", "font-size": "12px", color: MUTED });
  expect.soft(await style(page, ".lb-types b", ["font-size", "font-weight"])).toEqual({ "font-size": "13px", "font-weight": "600" });
  await page.screenshot({ path: "docs/shots/63-built.png", fullPage: true });

  // ---- board 63b: templates ----
  await page.goto("/hackathons/library/templates");
  await expect(page.locator(".dt")).toBeVisible();
  expect.soft(await style(page, ".dt", ["border-radius", "border-top-color"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER });
  expect.soft(await style(page, ".dt-head", ["padding-top", "padding-left", "column-gap", "font-size", "text-transform", "background-color"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "column-gap": "12px", "font-size": "11px", "text-transform": "uppercase", "background-color": "rgb(244, 247, 249)" });
  expect.soft(await style(page, ".dt-row:not(.dt-head)", ["padding-top", "padding-left", "font-size"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "font-size": "13.5px" });
  expect.soft(await style(page, ".dt-row .one-btn", ["font-size", "border-radius", "padding-left"])).toMatchObject({ "font-size": "12.5px", "border-radius": "999px", "padding-left": "20px" });
  await page.screenshot({ path: "docs/shots/63b-built.png", fullPage: true });
});
