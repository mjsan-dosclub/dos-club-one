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
  expect.soft(await style(page, ".bk-drop", ["border-top-width", "border-top-style", "border-top-color", "border-radius", "background-color", "padding-top", "padding-left", "text-align"])).toEqual({ "border-top-width": "2px", "border-top-style": "dashed", "border-top-color": "rgba(47, 138, 54, 0.4)", "border-radius": "18px", "background-color": "rgb(246, 251, 246)", "padding-top": "34px", "padding-left": "34px", "text-align": "center" });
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

// DSBK-02: steps 2 and 3 (Check rows, Result) against boards 80 and 81.
const csv = [
  "title,organizer,officialUrl,format,regStatus,startsOn,endsOn",
  "Sample Hack One,Sample Org A,https://example.test/ui-bulk-1,Online,Upcoming,2027-01-10,2027-01-11",
  "Sample Hack Two,Sample Org B,https://example.test/ui-bulk-2,In person,Upcoming,2027-01-12,2027-01-13",
  "Sample Hack Four,Sample Org D,https://example.test/ui-bulk-4,Virtual,Upcoming,2027-02-02,2027-02-03",
  "Sample Hack Five,Sample Org E,https://example.test/ui-0,Online,Upcoming,2027-02-14,2027-02-15",
].join("\r\n");
const AMBER = "rgb(183, 121, 31)";

test("DSBK-02 Bulk upload steps 2 and 3 match boards 80 and 81 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: token(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1160 });
  await page.goto("/hackathons/events/bulk");
  await page.locator("input[type=file]").setInputFiles({ name: "hackos-4.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByText("Ready to import")).toBeVisible();

  // ---- board 80 ----
  expect.soft(await style(page, ".bk-steps li", ["font-weight", "color"], 0)).toEqual({ "font-weight": "600", color: INK }); // done
  expect.soft(await style(page, ".bk-steps li", ["font-weight", "color"], 1)).toEqual({ "font-weight": "600", color: INK }); // current
  expect.soft(await style(page, ".bk-steps li", ["font-weight", "color"], 2)).toEqual({ "font-weight": "500", color: MUTED });
  expect.soft(await style(page, ".bk-stats", ["column-gap", "margin-bottom", "grid-template-columns"])).toMatchObject({ "column-gap": "14px", "margin-bottom": "16px" });
  expect.soft(await style(page, ".bk-stats .one-card", ["padding-top", "padding-left", "border-radius", "box-shadow", "background-color"])).toEqual({ "padding-top": "18px", "padding-left": "18px", "border-radius": "18px", "box-shadow": SHADOW, "background-color": WHITE });
  expect.soft(await style(page, ".bk-stats b", ["font-size", "font-weight", "color"], 0)).toEqual({ "font-size": "26px", "font-weight": "600", color: INK });
  expect.soft((await style(page, ".bk-stats b", ["color"], 1)).color).toBe(GREEN);
  expect.soft((await style(page, ".bk-stats b", ["color"], 2)).color).toBe(RED);
  expect.soft((await style(page, ".bk-stats b", ["color"], 3)).color).toBe(AMBER);
  expect.soft(await style(page, ".bk-stats span", ["font-size", "line-height", "color"], 0)).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED });
  expect.soft(await style(page, ".bk-two-wide", ["column-gap"])).toMatchObject({ "column-gap": "20px" });
  const [w1, w2] = await page.evaluate(() => [...document.querySelectorAll(".bk-two-wide > *")].map((e) => e.getBoundingClientRect().width));
  expect.soft(Math.abs(w1! / w2! - 2.4)).toBeLessThan(0.03);
  // filter tabs
  expect.soft(await style(page, ".bk-tabs", ["column-gap", "margin-bottom"])).toEqual({ "column-gap": "8px", "margin-bottom": "12px" });
  expect.soft(await style(page, ".bk-tabs button", ["padding-top", "padding-left", "border-radius", "font-size", "font-weight", "color", "background-color", "border-top-color"], 0)).toEqual({ "padding-top": "9px", "padding-left": "16px", "border-radius": "999px", "font-size": "13px", "font-weight": "600", color: GREEN, "background-color": "rgb(230, 243, 231)", "border-top-color": "rgba(47, 138, 54, 0.4)" });
  expect.soft(await style(page, ".bk-tabs button", ["font-weight", "color", "background-color", "border-top-color"], 1)).toEqual({ "font-weight": "500", color: INK, "background-color": WHITE, "border-top-color": BORDER });
  // table
  expect.soft(await style(page, ".bk-table", ["padding-top", "border-radius", "overflow-x", "box-shadow"])).toEqual({ "padding-top": "0px", "border-radius": "18px", "overflow-x": "hidden", "box-shadow": SHADOW });
  expect.soft(await style(page, ".bk-rh", ["padding-top", "padding-left", "column-gap", "background-color", "border-bottom-color"])).toEqual({ "padding-top": "12px", "padding-left": "18px", "column-gap": "12px", "background-color": "rgb(244, 247, 249)", "border-bottom-color": BORDER });
  expect.soft(await style(page, ".bk-rh > div", ["font-size", "letter-spacing", "text-transform", "color"], 0)).toEqual({ "font-size": MONO, "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED });
  const cols = await page.evaluate(() => [...document.querySelectorAll(".bk-rh > div")].map((e) => e.getBoundingClientRect().width));
  const sum = [0.5, 1, 1.5, 1.2, 0.9, 1, 2].reduce((a, b) => a + b, 0);
  [0.5, 1, 1.5, 1.2, 0.9, 1, 2].forEach((f, i) => expect.soft(Math.abs(cols[i]! / cols.reduce((a, b) => a + b, 0) - f / sum), `column ${i}`).toBeLessThan(0.01));
  expect.soft(await style(page, ".bk-row:not(.bk-rh)", ["padding-top", "padding-left", "column-gap", "font-size", "background-color", "border-bottom-color", "align-items"], 0)).toEqual({ "padding-top": "12px", "padding-left": "18px", "column-gap": "12px", "font-size": "13px", "background-color": WHITE, "border-bottom-color": BORDER, "align-items": "center" });
  expect.soft((await style(page, ".bk-row-fix", ["background-color"]))["background-color"]).toBe("rgb(255, 248, 246)");
  expect.soft((await style(page, ".bk-row-skip", ["background-color"]))["background-color"]).toBe("rgb(255, 251, 242)");
  expect.soft(await style(page, ".bk-row .bk-pill-ready", ["font-size", "letter-spacing", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": MONO, "letter-spacing": "0.33px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: GREEN, "background-color": "rgb(230, 243, 231)" });
  expect.soft(await style(page, ".bk-row .bk-pill-fix", ["letter-spacing", "color", "background-color"])).toEqual({ "letter-spacing": "normal", color: RED, "background-color": "rgb(251, 233, 231)" });
  expect.soft(await style(page, ".bk-row .bk-pill-skip", ["letter-spacing", "color", "background-color"])).toEqual({ "letter-spacing": "0.33px", color: AMBER, "background-color": "rgb(251, 241, 221)" });
  expect.soft((await style(page, ".bk-row-fix b", ["color"])).color).toBe(RED);
  expect.soft(await style(page, ".bk-foot", ["text-align", "padding-top", "font-size", "color"])).toEqual({ "text-align": "center", "padding-top": "12px", "font-size": "13px", color: MUTED });
  // side card
  expect.soft(await style(page, ".bk-two-wide .bk-card", ["padding-top", "border-radius"])).toEqual({ "padding-top": "22px", "border-radius": "18px" });
  expect.soft(await style(page, ".bk-stack", ["margin-top", "row-gap"])).toEqual({ "margin-top": "14px", "row-gap": "10px" });
  expect.soft(await style(page, ".bk-stack .one-btn", ["font-size", "padding-top", "padding-left", "border-radius"], 0)).toEqual({ "font-size": "12.5px", "padding-top": "11px", "padding-left": "20px", "border-radius": "999px" });
  await page.screenshot({ path: "docs/shots/80-built.png", fullPage: true });

  // ---- board 81 ----
  await page.getByRole("button", { name: /^Import \d+ rows?$/ }).click();
  await expect(page.getByText("Import finished")).toBeVisible();
  expect.soft(await style(page, ".bk-steps li", ["font-weight", "color"], 2)).toEqual({ "font-weight": "600", color: INK });
  expect.soft(await style(page, ".bk-banner", ["padding-top", "padding-left", "border-radius", "column-gap", "margin-bottom", "background-color", "border-top-color"])).toEqual({ "padding-top": "18px", "padding-left": "20px", "border-radius": "18px", "column-gap": "12px", "margin-bottom": "16px", "background-color": "rgb(230, 243, 231)", "border-top-color": "rgba(47, 138, 54, 0.267)" });
  expect.soft(await style(page, ".bk-tick", ["width", "height", "border-radius", "background-color", "color", "font-weight"])).toEqual({ width: "30px", height: "30px", "border-radius": "50%", "background-color": GREEN, color: WHITE, "font-weight": "700" });
  expect.soft(await style(page, ".bk-banner b", ["font-size", "font-weight"])).toEqual({ "font-size": "16px", "font-weight": "600" });
  expect.soft(await style(page, ".bk-banner p", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED, "margin-top": "0px" });
  expect.soft(await style(page, ".bk-stats3", ["grid-template-columns", "column-gap"])).toMatchObject({ "column-gap": "14px" });
  expect.soft(await style(page, ".bk-stats3 .one-card", ["padding-top", "padding-left"])).toEqual({ "padding-top": "20px", "padding-left": "20px" });
  expect.soft(await style(page, ".bk-stats3 b", ["font-size", "font-weight", "color"], 0)).toEqual({ "font-size": "30px", "font-weight": "600", color: GREEN });
  expect.soft(await style(page, ".bk-stats3 strong", ["font-weight", "margin-top"])).toEqual({ "font-weight": "600", "margin-top": "4px" });
  expect.soft(await style(page, ".bk-stats3 span", ["font-size", "line-height", "color"], 0)).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED });
  const cols3 = await page.evaluate(() => [...document.querySelectorAll(".bk-rh > div")].map((e) => e.getBoundingClientRect().width));
  [0.5, 1, 1.6, 2.4].forEach((f, i) => expect.soft(Math.abs(cols3[i]! / cols3.reduce((a, b) => a + b, 0) - f / 5.5), `result column ${i}`).toBeLessThan(0.01));
  expect.soft(await style(page, ".bk-row .bk-pill-added", ["color", "background-color", "letter-spacing"])).toEqual({ color: GREEN, "background-color": "rgb(230, 243, 231)", "letter-spacing": "0.33px" });
  expect.soft(await style(page, ".bk-more", ["margin-top", "margin-bottom", "font-size", "color"])).toEqual({ "margin-top": "10px", "margin-bottom": "10px", "font-size": "13px", color: MUTED });
  expect.soft(await style(page, ".bk-note", ["margin-top", "font-size", "line-height", "color"])).toEqual({ "margin-top": "14px", "font-size": "13px", "line-height": "19.5px", color: MUTED });
  await page.screenshot({ path: "docs/shots/81-built.png", fullPage: true });
});
