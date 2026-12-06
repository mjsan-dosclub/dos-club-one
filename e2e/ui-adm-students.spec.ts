import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// ADM-STU-01 Super Admin Students list (board 102) at 1280px. Values copied from the board HTML (project/102-AdmStudents.dc.html).
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = () => execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", BG = "rgb(244, 247, 249)", WHITE = "rgb(255, 255, 255)", GREEN = "rgb(47, 138, 54)", TINT = "rgb(230, 243, 231)", INK = "rgb(16, 34, 43)", BLUE = "rgb(21, 147, 195)", TICK = "rgb(184, 199, 207)";
const BTN = { "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-bottom": "11px", "padding-left": "20px", "padding-right": "20px" };

test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
});

test("ADM-STU-01 Students list matches board 102 at 1280px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto("/students");
  await expect(page.getByRole("heading", { level: 1, name: "Students" })).toBeVisible();
  expect.soft(await style(page, ".ops-pagehead h1", ["font-size", "font-weight", "letter-spacing"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px" });
  await expect(page.locator(".ops-pagehead .one-sub")).toHaveText("Every student across all chapters. Students are added only through Chapters, so there is no Add student button.");
  expect.soft(await style(page, ".ops-pagehead .one-sub", ["font-size", "color", "line-height", "margin-top"])).toEqual({ "font-size": "13px", color: MUTED, "line-height": "19.5px", "margin-top": "4px" });
  await expect(page.locator(".ops-main").getByRole("button", { name: /add student|upload/i })).toHaveCount(0);
  await expect(page.locator(".ops-main").getByRole("link", { name: /add student|upload/i })).toHaveCount(0);

  // toolbar
  expect.soft(await style(page, ".sl-bar", ["column-gap", "margin-bottom"])).toEqual({ "column-gap": "8px", "margin-bottom": "12px" });
  expect.soft(await style(page, ".sl-search", ["border-radius", "padding-top", "padding-left", "font-size", "min-width", "border-top-color", "background-color"])).toEqual({ "border-radius": "999px", "padding-top": "10px", "padding-left": "16px", "font-size": "13.5px", "min-width": "260px", "border-top-color": BORDER, "background-color": WHITE });
  await expect(page.locator(".sl-search")).toHaveAttribute("placeholder", "Search name, email, phone or code");
  await expect(page.locator(".sl-bar .one-btn")).toHaveText(["Columns", "Export"]);
  expect.soft(await style(page, ".sl-bar .one-btn", ["color", "background-color", "border-top-color", "height", ...Object.keys(BTN)])).toEqual({ color: INK, "background-color": WHITE, "border-top-color": BORDER, height: "41px", ...BTN });

  // filter row
  expect.soft(await style(page, ".sl-filters", ["column-gap", "margin-bottom"])).toEqual({ "column-gap": "8px", "margin-bottom": "14px" });
  await expect(page.locator(".sl-pill-k")).toHaveText(["Chapter", "Department", "Degree", "Status", "Grad. year"]);
  expect.soft(await style(page, ".sl-pill", ["padding-top", "padding-left", "border-radius", "font-size", "font-weight", "column-gap", "color", "background-color", "border-top-color"])).toEqual({ "padding-top": "8px", "padding-left": "14px", "border-radius": "999px", "font-size": "13px", "font-weight": "500", "column-gap": "8px", color: INK, "background-color": WHITE, "border-top-color": BORDER });
  expect.soft(await style(page, ".sl-pill-k", ["color"])).toEqual({ color: MUTED });
  expect.soft(await style(page, ".sl-caret", ["font-size", "color"])).toEqual({ "font-size": "10px", color: MUTED });
  expect.soft(await style(page, ".sl-clear", ["font-size", "color", "padding-left"])).toEqual({ "font-size": "13px", color: MUTED, "padding-left": "6px" });
  await expect(page.locator(".sl-clear")).toHaveText("Clear filters");

  // table
  await expect(page.locator(".sl-th > div")).toHaveText(["", "Code", "Name", "Email", "Phone", "Chapter", "Department", "Grad. year", "Status"]);
  expect.soft(await style(page, ".sl-table", ["border-radius", "border-top-color", "overflow-x", "box-shadow"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "overflow-x": "hidden", "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  expect.soft(await style(page, ".sl-th", ["column-gap", "padding-top", "padding-left", "font-size", "letter-spacing", "text-transform", "color", "background-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "18px", "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED, "background-color": BG });
  expect.soft(await style(page, ".sl-row", ["column-gap", "padding-top", "padding-left", "font-size", "background-color", "border-bottom-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "18px", "font-size": "13.5px", "background-color": WHITE, "border-bottom-color": BORDER });
  const cols = await page.evaluate(() => getComputedStyle(document.querySelector(".sl-row")!).gridTemplateColumns.split(" ").length);
  expect(cols).toBe(9);
  expect.soft(await style(page, ".sl-code", ["font-size"])).toEqual({ "font-size": "12.5px" });
  expect.soft(await style(page, ".sl-name", ["font-weight"])).toEqual({ "font-weight": "700" });
  expect.soft(await style(page, ".sl-mut", ["color"])).toEqual({ color: MUTED });
  expect.soft(await style(page, ".sl-row .one-badge", ["font-size", "letter-spacing", "padding-top", "padding-left", "border-radius"])).toEqual({ "font-size": "11px", "letter-spacing": "0.33px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px" });
  expect.soft(await style(page, ".sl-box", ["width", "height", "border-radius", "border-top-width", "border-top-color", "background-color"])).toEqual({ width: "18px", height: "18px", "border-radius": "5px", "border-top-width": "1px", "border-top-color": TICK, "background-color": WHITE });
  const rows = page.getByTestId("student-row");
  await expect(rows).toHaveCount(25);
  await expect(rows.first().locator(".sl-code")).toHaveText(/^DOS-\d{4}-\d{5}$/);
  const link = page.locator(".sl-link").first();
  if (await link.count()) expect.soft(await style(page, ".sl-link", ["color", "font-weight"])).toEqual({ color: BLUE, "font-weight": "500" });
  expect.soft(await style(page, ".sl-foot", ["padding-top", "padding-left", "font-size", "color"])).toEqual({ "padding-top": "12px", "padding-left": "18px", "font-size": "13px", color: MUTED });
  await expect(page.getByTestId("result-count")).toHaveText(/^Showing 1 to 25 of [\d,]+$/);
  await expect(page.locator(".sl-pager .one-btn")).toHaveText(["Previous", "Next"]);
  await expect(page.getByRole("button", { name: "Previous" })).toBeDisabled();
  expect.soft(await style(page, ".sl-pager .one-btn:disabled", ["background-color", "color", "cursor"])).toEqual({ "background-color": "rgb(238, 242, 244)", color: "rgb(107, 123, 132)", cursor: "not-allowed" });
  expect.soft(await style(page, ".sl-page", ["font-weight", "color"])).toEqual({ "font-weight": "600", color: INK });
  await expect(page.locator(".sl-page")).toHaveText(/^Page 1 of \d+$/);

  // selection bar
  await expect(page.locator(".sl-sel")).toHaveCount(0);
  await rows.first().locator(".sl-cb").click();
  await expect(page.locator(".sl-sel-n")).toHaveText("1 selected");
  expect.soft(await style(page, ".sl-sel", ["background-color", "border-top-color", "border-radius", "padding-top", "padding-left", "margin-bottom", "font-size", "column-gap"])).toEqual({ "background-color": TINT, "border-top-color": GREEN, "border-radius": "14px", "padding-top": "10px", "padding-left": "16px", "margin-bottom": "12px", "font-size": "13.5px", "column-gap": "12px" });
  expect.soft(await style(page, ".sl-sel-n", ["font-weight", "color"])).toEqual({ "font-weight": "600", color: GREEN });
  await expect(page.locator(".sl-sel .one-btn")).toHaveText(["Change status", "Move to Recycle bin"]);
  expect.soft(await style(page, ".sl-row .sl-box", ["background-color", "border-top-color"])).toEqual({ "background-color": GREEN, "border-top-color": GREEN });
  await expect(page.locator(".sl-sel .sl-clear")).toHaveText("Clear");

  // columns panel
  await page.getByRole("button", { name: "Columns" }).click();
  await expect(page.locator(".sl-panel .sl-col > span:last-child, .sl-panel .sl-col > span:nth-child(2)")).toHaveCount(8 + 1);
  expect.soft(await style(page, ".sl-panel", ["padding-top", "padding-left", "border-radius", "box-shadow"])).toEqual({ "padding-top": "20px", "padding-left": "20px", "border-radius": "18px", "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  expect.soft(await style(page, ".sl-cols", ["margin-top", "row-gap"])).toEqual({ "margin-top": "10px", "row-gap": "10px" });
  expect.soft(await style(page, ".sl-col", ["column-gap", "font-size"])).toEqual({ "column-gap": "10px", "font-size": "13.5px" });
  expect.soft(await style(page, ".sl-always", ["font-size", "color"])).toEqual({ "font-size": "12px", color: MUTED });
  expect.soft(await style(page, ".sl-note", ["font-size", "margin-top", "color"])).toEqual({ "font-size": "12.5px", "margin-top": "12px", color: MUTED });
  await expect(page.locator(".sl-note")).toHaveText("Export uses the columns and filters you see. It is logged.");
  await page.screenshot({ path: "docs/shots/102-built-panel.png", fullPage: true });
  await page.getByRole("button", { name: "Columns" }).click();
  await page.screenshot({ path: "docs/shots/102-built.png", fullPage: true });
});

test("ADM-STU-01 filters, paging, columns and export", async ({ page }) => {
  await page.goto("/students");
  const rows = page.getByTestId("student-row");
  await expect(rows).toHaveCount(25);
  const total = Number((await page.getByTestId("result-count").innerText()).split(" of ")[1]!.replace(/,/g, ""));
  if (total > 25) {
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByTestId("result-count")).toHaveText(/^Showing 26 to /);
    await expect(page.getByRole("button", { name: "Previous" })).toBeEnabled();
  }
  // a filter is applied on the server and returns to page 1
  await page.locator("#f-status").selectOption({ index: 1 });
  await expect(page.getByTestId("result-count")).toHaveText(/^Showing 1 to /);
  // search with no match shows the no-match state and Clear filters brings the list back
  await page.getByLabel("Search students").fill("zz-no-such-student-zz");
  await expect(page.locator(".sl-state-t")).toHaveText("No student matches");
  await page.locator(".sl-state").getByRole("button", { name: "Clear filters" }).click();
  await expect(rows).toHaveCount(25);
  // hiding a column removes it from the table
  await page.getByRole("button", { name: "Columns" }).click();
  await page.getByRole("checkbox", { name: "Phone" }).uncheck();
  await expect(page.locator(".sl-th > div", { hasText: "Phone" })).toHaveCount(0);
  const cols = await page.evaluate(() => getComputedStyle(document.querySelector(".sl-row")!).gridTemplateColumns.split(" ").length);
  expect(cols).toBe(8);
  // export uses the visible columns
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await expect(page.locator(".sl-state-t")).toHaveText("Export ready to download");
  // DC-226: the panel is as wide as the table and can be closed
  const [cardW, tableW] = await page.evaluate(() => [document.querySelector(".sl-state")!.getBoundingClientRect().width, document.querySelector(".sl-table")!.getBoundingClientRect().width]);
  expect(Math.round(cardW)).toBe(Math.round(tableW));
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.locator(".sl-state")).toHaveCount(0);
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download CSV" }).click()]);
  const text = await (await import("node:fs/promises")).readFile((await dl.path())!, "utf8");
  expect(text.replace(/^\uFEFF/, "").split(/\r?\n/)[0]).toBe("Student code,Full name,Email,Chapter,Department,Graduation year,Status");
  await page.getByRole("checkbox", { name: "Phone" }).check(); // the panel is still open; restore the saved preference
});

test("ADM-STU-01 loading and error states", async ({ page }) => {
  await page.route("**/api/students/query", async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "boom" }) });
  });
  await page.goto("/students");
  await expect(page.locator(".sl-skel")).toBeVisible();
  expect.soft(await style(page, ".sl-bar-s", ["height", "border-radius", "background-color"])).toEqual({ height: "10px", "border-radius": "8px", "background-color": "rgb(234, 240, 243)" });
  await expect(page.locator(".sl-state-t")).toHaveText("We could not load the students");
  expect.soft(await style(page, ".sl-state-t", ["color", "font-size", "font-weight"])).toEqual({ color: "rgb(192, 57, 43)", "font-size": "15px", "font-weight": "600" });
  await page.unroute("**/api/students/query");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("student-row")).toHaveCount(25);
});
