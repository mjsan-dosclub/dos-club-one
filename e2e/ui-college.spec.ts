import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-01 to DSC-02: the built College pages against their canvas boards (computed styles at 1280px) and the screenshots for docs/shots.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const token = (bannerDays?: number) => execSync("npx tsx e2e/ui-college-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB, ...(bannerDays === undefined ? {} : { BANNER_DAYS: String(bannerDays) }) }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", GREEN = "rgb(47, 138, 54)", GREEN_TINT = "rgb(230, 243, 231)", WHITE = "rgb(255, 255, 255)", BG = "rgb(244, 247, 249)";
const BTN = { "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-right": "20px", "padding-bottom": "11px", "padding-left": "20px", height: "41px", "border-top-width": "1px" };
const BTN_KEYS = Object.keys(BTN);

test.beforeEach(async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: token(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
});

test("DSC-01 Students list matches board 89 at 1280px", async ({ page }) => {
  await page.goto("/college/students");
  await expect(page.getByRole("heading", { level: 1, name: "Students" })).toBeVisible();
  expect.soft(await style(page, ".cs-page h1", ["font-size", "font-weight", "letter-spacing", "color", "margin-top"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px", color: INK, "margin-top": "0px" });
  expect.soft(await style(page, ".cs-head .one-sub", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED, "margin-top": "4px" });
  expect.soft(await style(page, ".cs-head .one-btn", BTN_KEYS)).toEqual(BTN);
  expect.soft(await style(page, ".cs-head .one-btn", ["background-color", "color", "border-top-color"])).toEqual({ "background-color": WHITE, color: INK, "border-top-color": BORDER });
  expect.soft(await style(page, ".cs-search", ["font-size", "border-radius", "padding-top", "padding-left", "background-color", "border-top-color", "min-width"])).toEqual({ "font-size": "13.5px", "border-radius": "999px", "padding-top": "10px", "padding-left": "16px", "background-color": WHITE, "border-top-color": BORDER, "min-width": "260px" });
  expect.soft(await style(page, ".cs-filters", ["column-gap", "margin-bottom"])).toEqual({ "column-gap": "10px", "margin-bottom": "14px" });
  expect.soft(await style(page, ".cs-chip-on", ["font-size", "font-weight", "color", "background-color", "border-top-color", "padding-top", "padding-left", "border-radius", "height"])).toEqual({ "font-size": "13px", "font-weight": "600", color: GREEN, "background-color": GREEN_TINT, "border-top-color": GREEN, "padding-top": "8px", "padding-left": "14px", "border-radius": "999px", height: "35px" });
  expect.soft(await style(page, ".cs-chip:not(.cs-chip-on)", ["font-size", "font-weight", "color", "background-color", "border-top-color"])).toEqual({ "font-size": "13px", "font-weight": "500", color: MUTED, "background-color": WHITE, "border-top-color": BORDER });
  expect.soft(await style(page, ".cs-table", ["border-radius", "border-top-color", "box-shadow", "overflow"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px", overflow: "hidden" });
  expect.soft(await style(page, ".cs-th", ["padding-top", "padding-left", "column-gap", "background-color", "font-size", "letter-spacing", "text-transform", "color", "grid-template-columns"])).toEqual({ "padding-top": "12px", "padding-left": "18px", "column-gap": "12px", "background-color": BG, "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED, "grid-template-columns": "28px 243.609px 84.7344px 95.3281px 137.688px 105.922px 84.7344px 201.234px 84.7344px" }); // columns 28px 2.3fr .8fr .9fr 1.3fr 1fr .8fr 1.9fr .8fr as board 89; x positions equal the board render
  expect.soft(await style(page, ".cs-row:not(.cs-th)", ["padding-top", "padding-left", "font-size", "border-bottom-color", "column-gap"])).toEqual({ "padding-top": "12px", "padding-left": "18px", "font-size": "13.5px", "border-bottom-color": BORDER, "column-gap": "12px" });
  expect.soft(await style(page, ".cs-name", ["font-weight", "font-size"])).toEqual({ "font-weight": "700", "font-size": "13.5px" });
  expect.soft(await style(page, ".cs-mail", ["font-size", "color"])).toEqual({ "font-size": "12px", color: MUTED });
  expect.soft(await style(page, ".cs-box", ["width", "height", "border-radius", "border-top-width", "border-top-color"])).toEqual({ width: "18px", height: "18px", "border-radius": "5px", "border-top-width": "1px", "border-top-color": "rgb(184, 199, 207)" });
  expect.soft(await style(page, ".cs-row .one-badge-ok", ["font-size", "letter-spacing", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "11px", "letter-spacing": "0.33px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: GREEN, "background-color": GREEN_TINT });
  expect.soft(await style(page, ".cs-foot", ["padding-top", "padding-left", "font-size", "color"])).toEqual({ "padding-top": "12px", "padding-left": "18px", "font-size": "13px", color: MUTED });
  expect.soft(await style(page, ".cs-note", ["margin-top"])).toEqual({ "margin-top": "14px" });
  expect.soft(await style(page, ".cs-note .one-notice", ["border-radius", "padding-top", "padding-left", "background-color", "column-gap"])).toEqual({ "border-radius": "14px", "padding-top": "12px", "padding-left": "14px", "background-color": "rgb(227, 243, 250)", "column-gap": "12px" });
  await page.screenshot({ path: "docs/shots/89-built.png", fullPage: true });
  // select two rows: the bulk bar of board 90
  await page.getByRole("checkbox", { name: /Select Arun K\./ }).click();
  await page.getByRole("checkbox", { name: /Select Divya S\./ }).click();
  await expect(page.getByText("2 students selected")).toBeVisible();
  expect.soft(await style(page, ".cs-row-sel", ["background-color"])).toEqual({ "background-color": "rgb(246, 251, 246)" });
  expect.soft(await style(page, ".cs-box-on", ["background-color", "border-top-color"])).toEqual({ "background-color": GREEN, "border-top-color": GREEN });
  expect.soft(await style(page, ".cs-bar", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow"])).toEqual({ "padding-top": "16px", "padding-left": "16px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  expect.soft(await style(page, ".cs-bar b", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
  expect.soft(await style(page, ".cs-bar .one-btn:last-child", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": GREEN, color: WHITE });
});

test("DSC-02 Student panel and confirmations match board 90 at 1280px", async ({ page }) => {
  await page.goto("/college/students");
  await page.getByRole("button", { name: "View" }).first().click();
  const panel = page.locator(".cs-panel");
  await expect(panel).toBeVisible();
  expect.soft(await style(page, ".cs-panel", ["padding-top", "border-radius", "border-top-color", "background-color"])).toEqual({ "padding-top": "24px", "border-radius": "18px", "border-top-color": BORDER, "background-color": WHITE });
  expect.soft(await style(page, ".cs-p-name", ["font-size", "font-weight"])).toEqual({ "font-size": "22px", "font-weight": "600" });
  expect.soft(await style(page, ".cs-panel .cs-p-top .one-sub", ["font-size", "line-height", "color"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED });
  expect.soft(await style(page, ".cs-p-badges", ["margin-top", "column-gap"])).toEqual({ "margin-top": "10px", "column-gap": "6px" });
  expect.soft(await style(page, ".cs-kv", ["margin-top"])).toEqual({ "margin-top": "14px" });
  expect.soft(await style(page, ".cs-kv > div", ["padding-top", "padding-bottom", "font-size", "border-top-color", "column-gap"])).toEqual({ "padding-top": "10px", "padding-bottom": "10px", "font-size": "13.5px", "border-top-color": BORDER, "column-gap": "12px" });
  expect.soft(await style(page, ".cs-kv > div span:first-child", ["color", "font-weight"])).toEqual({ color: MUTED, "font-weight": "400" });
  expect.soft(await style(page, ".cs-kv > div span:last-child", ["font-weight", "text-align"])).toEqual({ "font-weight": "500", "text-align": "right" });
  expect.soft(await style(page, ".cs-p-sec .one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color", "margin-top"], 0)).toMatchObject({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".cs-p-tbl", ["margin-top", "border-radius", "border-top-color", "overflow"])).toEqual({ "margin-top": "8px", "border-radius": "12px", "border-top-color": BORDER, overflow: "hidden" });
  expect.soft(await style(page, ".cs-p-tbl .cs-th", ["grid-template-columns", "padding-top", "padding-left"])).toMatchObject({ "padding-top": "12px", "padding-left": "18px" });
  expect.soft(await style(page, ".cs-p-act", ["margin-top", "column-gap"])).toEqual({ "margin-top": "16px", "column-gap": "10px" });
  expect.soft(await style(page, ".cs-p-act .one-btn", BTN_KEYS)).toEqual(BTN);
  await page.screenshot({ path: "docs/shots/90-built.png", fullPage: true });

  // one student: simple confirm
  await page.getByRole("button", { name: "Deactivate", exact: true }).click();
  const dlg = page.getByRole("alertdialog");
  await expect(dlg.getByRole("heading")).toContainText("Deactivate");
  expect.soft(await style(page, ".cs-dialog", ["padding-top", "border-radius", "border-top-color", "background-color"])).toEqual({ "padding-top": "26px", "border-radius": "18px", "border-top-color": BORDER, "background-color": WHITE });
  expect.soft(await style(page, ".cs-dialog h2", ["font-size", "font-weight"])).toEqual({ "font-size": "18px", "font-weight": "600" });
  expect.soft(await style(page, ".cs-dialog p", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13.5px", "line-height": "20.25px", color: MUTED, "margin-top": "8px" });
  expect.soft(await style(page, ".cs-dialog-act", ["margin-top", "column-gap", "justify-content"])).toEqual({ "margin-top": "16px", "column-gap": "10px", "justify-content": "flex-end" });
  expect.soft(await style(page, ".cs-dialog-act .one-btn:last-child", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": GREEN, color: WHITE });
  await dlg.getByRole("button", { name: "Cancel" }).click();
  await expect(dlg).toHaveCount(0);
});

test("DSC-02 more than 5 students needs the typed words; the button stays off until they match", async ({ page }) => {
  await page.goto("/college/students?status=active");
  // only 5 active in the fixture: select them all plus nothing more, so use the confirm text rule on the page with 6 selected by also choosing the invited one
  await page.goto("/college/students");
  await page.waitForLoadState("networkidle"); // the page must be interactive before the clicks
  for (const box of await page.getByRole("checkbox").all()) await box.click(); // all seven
  await expect(page.getByText("7 students selected")).toBeVisible();
  await page.getByRole("button", { name: "Deactivate selected" }).click();
  const dlg = page.getByRole("alertdialog");
  await expect(dlg.getByRole("heading", { name: "Deactivate 7 students?" })).toBeVisible();
  const go = dlg.getByRole("button", { name: "Deactivate 7 students" });
  await expect(go).toBeDisabled();
  expect.soft(await style(page, ".cs-dialog .one-btn:disabled", ["background-color", "color", "cursor"])).toEqual({ "background-color": "rgb(238, 242, 244)", color: "rgb(107, 123, 132)", cursor: "not-allowed" });
  expect.soft(await style(page, ".cs-dialog label", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px" });
  expect.soft(await style(page, ".cs-dialog .one-input", ["border-radius", "padding-left", "font-size", "border-top-color"])).toEqual({ "border-radius": "12px", "padding-left": "14px", "font-size": "14px", "border-top-color": BORDER });
  await dlg.getByLabel(/Type DEACTIVATE 7/).fill("DEACTIVATE 6");
  await expect(go).toBeDisabled();
  await dlg.getByLabel(/Type DEACTIVATE 7/).fill("DEACTIVATE 7");
  await expect(go).toBeEnabled();
});

const epId = (n: number) => execSync(`psql "${TEST_DB}" -Atc "select id from osf.episodes where episode_number=${n}"`, { encoding: "utf8" }).trim();

test("DSC-03 Sessions list matches board 91 at 1280px", async ({ page }) => {
  await page.goto("/college/sessions");
  await expect(page.getByRole("heading", { level: 1, name: "Sessions" })).toBeVisible();
  expect.soft(await style(page, ".cs-page h1", ["font-size", "font-weight", "letter-spacing", "color"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px", color: INK });
  expect.soft(await style(page, ".cs-head .one-sub", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED, "margin-top": "4px" });
  expect.soft(await style(page, ".cs-head .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".cs-table", ["border-radius", "border-top-color", "box-shadow"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  expect.soft(await style(page, ".cs-th", ["padding-top", "padding-left", "column-gap", "background-color", "font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "padding-top": "12px", "padding-left": "18px", "column-gap": "12px", "background-color": BG, "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".cs-row-sessions:not(.cs-th)", ["padding-top", "padding-left", "font-size", "border-bottom-color", "column-gap", "grid-template-columns"])).toEqual({ "padding-top": "12px", "padding-left": "18px", "font-size": "13.5px", "border-bottom-color": BORDER, "column-gap": "12px", "grid-template-columns": "285.734px 129.875px 168.844px 90.9062px 90.9219px 90.9219px 103.891px 116.906px" });
  expect.soft(await style(page, ".cs-row .one-btn", BTN_KEYS)).toEqual(BTN);
  expect.soft(await style(page, ".cs-foot", ["padding-top", "padding-left", "font-size", "color"])).toEqual({ "padding-top": "12px", "padding-left": "18px", "font-size": "13px", color: MUTED });
  expect.soft(await style(page, ".cs-note .one-notice", ["border-radius", "padding-top", "padding-left", "background-color"])).toEqual({ "border-radius": "14px", "padding-top": "12px", "padding-left": "14px", "background-color": "rgb(227, 243, 250)" });
  await expect(page.getByText("Upcoming", { exact: true })).toBeVisible();
  await expect(page.getByText("Report pending", { exact: true })).toBeVisible();
  await page.screenshot({ path: "docs/shots/91-built.png", fullPage: true });
});

test("DSC-04 Session detail matches board 92 at 1280px", async ({ page }) => {
  await page.goto(`/college/sessions/${epId(9920)}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Reading real code");
  expect.soft(await style(page, ".cs-page h1", ["font-size", "font-weight", "letter-spacing"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px" });
  expect.soft(await style(page, ".cs-head .seat-actions", ["column-gap"])).toEqual({ "column-gap": "10px" });
  expect.soft(await style(page, ".cs-tiles", ["grid-template-columns", "column-gap", "margin-bottom"])).toEqual({ "grid-template-columns": "286.5px 286.5px 286.5px 286.5px", "column-gap": "18px", "margin-bottom": "18px" });
  expect.soft(await style(page, ".cs-tiles .one-card", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow"])).toEqual({ "padding-top": "18px", "padding-left": "18px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  expect.soft(await style(page, ".cs-tile-n", ["font-size", "font-weight"])).toEqual({ "font-size": "26px", "font-weight": "600" });
  expect.soft(await style(page, ".cs-tiles .one-sub", ["font-size", "line-height", "color"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED });
  expect.soft(await style(page, ".cs-filters", ["column-gap", "margin-bottom"])).toEqual({ "column-gap": "10px", "margin-bottom": "14px" });
  expect.soft(await style(page, ".cs-chip-on", ["font-weight", "color", "background-color", "border-top-color"])).toEqual({ "font-weight": "600", color: GREEN, "background-color": GREEN_TINT, "border-top-color": GREEN });
  expect.soft(await style(page, ".cs-row-detail:not(.cs-th)", ["padding-top", "padding-left", "font-size", "column-gap", "grid-template-columns"])).toEqual({ "padding-top": "12px", "padding-left": "18px", "font-size": "13.5px", "column-gap": "12px", "grid-template-columns": "458.734px 208.516px 208.516px 250.234px" });
  expect.soft(await style(page, ".cs-row-detail .one-badge-ok", ["font-size", "padding-top", "padding-left", "color", "background-color"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", color: GREEN, "background-color": GREEN_TINT });
  await page.screenshot({ path: "docs/shots/92-built.png", fullPage: true });
  // the report is not in: the waiting card, everyone Pending
  await page.goto(`/college/sessions/${epId(9918)}`);
  await expect(page.getByText("Waiting for the Zoom report")).toBeVisible();
  await expect(page.getByText(/Nobody is marked Absent until the report arrives/)).toBeVisible();
  expect.soft(await style(page, ".cs-wait", ["padding-top", "max-width", "border-radius"])).toEqual({ "padding-top": "20px", "max-width": "560px", "border-radius": "18px" });
  // an upcoming session has no detail page
  await page.goto(`/college/sessions/${epId(9921)}`);
  await expect(page.getByText(/could not be found|404/i).first()).toBeVisible();
  await expect(page.locator(".cs-tiles")).toHaveCount(0);
});

test("DSC-05 Overview matches board 19 at 1280px", async ({ page }) => {
  await page.goto("/college");
  await expect(page.getByRole("heading", { level: 1, name: "UI Sample College of Engineering" })).toBeVisible();
  expect.soft(await style(page, ".cs-page h1", ["font-size", "font-weight", "letter-spacing", "color"])).toEqual({ "font-size": "32px", "font-weight": "600", "letter-spacing": "-0.8px", color: INK });
  expect.soft(await style(page, ".co-sub", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED, "margin-top": "6px" });
  expect.soft(await style(page, ".co-gap", ["height"], 0)).toEqual({ height: "20px" });
  expect.soft(await style(page, ".co-stats", ["grid-template-columns", "column-gap"])).toEqual({ "grid-template-columns": "288px 288px 288px 288px", "column-gap": "16px" });
  expect.soft(await style(page, ".co-stats .one-card", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow"])).toEqual({ "padding-top": "20px", "padding-left": "20px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  expect.soft(await style(page, ".co-stats .one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".co-n", ["font-size", "font-weight", "margin-top"])).toEqual({ "font-size": "30px", "font-weight": "600", "margin-top": "6px" });
  expect.soft(await style(page, ".co-stats .one-sub", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED, "margin-top": "2px" });
  expect.soft(await style(page, ".co-cols", ["grid-template-columns", "column-gap"])).toEqual({ "grid-template-columns": "688.328px 491.656px", "column-gap": "20px" });
  expect.soft(await style(page, ".co-cols .one-card", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "22px", "padding-left": "22px", "border-radius": "18px" });
  expect.soft(await style(page, ".co-line", ["padding-top", "padding-bottom", "font-size", "border-bottom-color", "justify-content"])).toEqual({ "padding-top": "12px", "padding-bottom": "12px", "font-size": "13.5px", "border-bottom-color": BORDER, "justify-content": "space-between" });
  expect.soft(await style(page, ".co-line > span:last-child", ["color"])).toEqual({ color: MUTED });
  expect.soft(await style(page, ".co-att", ["margin-top", "row-gap"])).toEqual({ "margin-top": "10px", "row-gap": "10px" });
  await expect(page.getByText("Sent, not yet claimed")).toBeVisible();
  await page.screenshot({ path: "docs/shots/19-built.png", fullPage: true });
});

test("DSC-06 Reports matches board 21 at 1280px", async ({ page }) => {
  await page.goto("/college/reports");
  await expect(page.getByRole("heading", { level: 1, name: "Attendance reports" })).toBeVisible();
  expect.soft(await style(page, ".cs-page h1", ["font-size", "font-weight", "letter-spacing"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px" });
  expect.soft(await style(page, ".cs-head .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".cs-table", ["border-radius", "border-top-color", "box-shadow", "overflow"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "box-shadow": "none", overflow: "hidden" });
  expect.soft(await style(page, ".cs-th", ["padding-top", "padding-left", "column-gap", "background-color", "font-size", "letter-spacing", "text-transform", "color", "grid-template-columns"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "column-gap": "12px", "background-color": BG, "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED, "grid-template-columns": "419.25px 174.688px 174.688px 174.688px 174.688px" });
  expect.soft(await style(page, ".cs-table .cs-row:not(.cs-th)", ["padding-top", "padding-left", "font-size", "border-bottom-color"])).toEqual({ "padding-top": "12px", "padding-left": "16px", "font-size": "13.5px", "border-bottom-color": BORDER });
  await expect(page.getByText("Time is counted to the second.")).toBeVisible();
  await page.screenshot({ path: "docs/shots/21-built.png", fullPage: true });
});

const TINT = { info: "rgb(227, 243, 250)", warn: "rgb(251, 241, 221)", danger: "rgb(251, 233, 231)" };
const ICON = { info: "rgb(21, 147, 195)", warn: "rgb(183, 121, 31)", danger: "rgb(192, 57, 43)" };

test("DSC-07 Chapter end banner matches board 93 at 1280px; Dismiss for today hides it; the last day and ended cannot be dismissed", async ({ page, context }) => {
  const cases: [number, "info" | "warn" | "danger", string, boolean][] = [[30, "info", "Your chapter ends in 30 days", true], [7, "warn", "Your chapter ends in 7 days", true], [1, "warn", "Your chapter ends tomorrow", false], [-1, "danger", "Your chapter has ended", false]];
  for (const [days, tone, title, dismissible] of cases) {
    await context.clearCookies();
    await context.addCookies([{ name: "dos_session", value: token(days), url: "http://localhost:3100" }]);
    await page.goto("/college/students");
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    expect.soft(await style(page, ".cb .one-notice", ["border-radius", "padding-top", "padding-left", "column-gap", "background-color"])).toEqual({ "border-radius": "14px", "padding-top": "12px", "padding-left": "14px", "column-gap": "12px", "background-color": TINT[tone] });
    expect.soft(await style(page, ".cb .one-notice-icon", ["width", "height", "border-radius", "background-color", "font-size", "font-weight"])).toEqual({ width: "22px", height: "22px", "border-radius": "50%", "background-color": ICON[tone], "font-size": "13px", "font-weight": "700" });
    expect.soft(await style(page, ".cb .one-notice b", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
    expect.soft(await style(page, ".cb .one-notice span", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13px", "line-height": "18.85px", color: MUTED, "margin-top": "2px" });
    // above the page title
    const bannerBox = (await page.locator(".cb").boundingBox())!, titleBox = (await page.getByRole("heading", { level: 1 }).first().boundingBox())!;
    expect(bannerBox.y, `banner at ${bannerBox.y}, title at ${titleBox.y}`).toBeLessThan(titleBox.y);
    if (days === 30) await page.screenshot({ path: "docs/shots/93-built.png", fullPage: true });
    if (!dismissible) { await expect(page.getByRole("button", { name: "Dismiss for today" })).toHaveCount(0); continue; }
    expect.soft(await style(page, ".cb-act", ["margin-top", "column-gap"])).toEqual({ "margin-top": "12px", "column-gap": "10px" });
    expect.soft(await style(page, ".cb-act .one-btn", BTN_KEYS)).toEqual(BTN);
    await page.getByRole("button", { name: "Dismiss for today" }).click();
    await expect(page.getByText(title, { exact: true })).toHaveCount(0);
    await page.goto("/college/seats"); // every College page, same day
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(title, { exact: true })).toHaveCount(0);
  }
  // it shows on the other College pages too (not dismissed here)
  await context.clearCookies();
  await context.addCookies([{ name: "dos_session", value: token(7), url: "http://localhost:3100" }]);
  for (const path of ["/college", "/college/students", "/college/seats", "/college/sessions", "/college/reports"]) {
    await page.goto(path);
    await expect(page.getByText("Your chapter ends in 7 days", { exact: true })).toBeVisible();
  }
});
