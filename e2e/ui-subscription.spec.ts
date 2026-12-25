import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-36 College Subscription (board 96) at 1280px: Choose students to keep, its actions, and the Waiting and Renewed states.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const token = (pending: boolean, state = "") => execSync("npx tsx e2e/ui-subscription-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB, PENDING: pending ? "1" : "0", STATE: state }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", GREEN = "rgb(47, 138, 54)", WHITE = "rgb(255, 255, 255)", BG = "rgb(244, 247, 249)", TINT = "rgb(246, 251, 246)";
const BTN = { "font-size": "12.5px", "font-weight": "600", "letter-spacing": "normal", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px" };

test("DSC-36 Choose students to keep matches board 96 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: token(true), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/college/subscription");
  await expect(page.getByRole("heading", { level: 1, name: "Subscription" })).toBeVisible();
  expect.soft(await style(page, ".cs-head h1", ["font-size", "font-weight"])).toEqual({ "font-size": "28px", "font-weight": "600" });
  // stepper
  expect.soft(await style(page, ".sb-steps", ["padding-top", "padding-left", "padding-bottom", "column-gap", "border-radius"])).toEqual({ "padding-top": "18px", "padding-left": "18px", "padding-bottom": "24px", "column-gap": "28px", "border-radius": "18px" });
  expect.soft(await style(page, ".sb-dot", ["width", "height", "font-size", "border-radius", "background-color", "color"])).toEqual({ width: "26px", height: "26px", "font-size": "12px", "border-radius": "50%", "background-color": GREEN, color: WHITE });
  expect.soft(await style(page, ".sb-dot", ["background-color", "color", "border-top-color"], 2)).toEqual({ "background-color": WHITE, color: MUTED, "border-top-color": "rgb(184, 199, 207)" });
  await expect(page.locator(".sb-step-t")).toHaveText(["DOS Club records your payment", "Choose students to keep", "Renewed"]);
  expect.soft(await style(page, ".sb-step-now", ["font-size", "font-weight"])).toEqual({ "font-size": "13.5px", "font-weight": "600" });
  // two columns
  const w = await page.evaluate(() => Array.from(document.querySelector(".sb-grid")!.children).map((e) => Math.round(e.getBoundingClientRect().width)));
  expect(Math.round((w[0]! / w[1]!) * 10) / 10).toBeCloseTo(1.6, 0);
  expect.soft(await style(page, ".sb-grid", ["column-gap", "align-items"])).toEqual({ "column-gap": "22px", "align-items": "start" });
  expect.soft(await style(page, ".sb-choose", ["padding-top", "padding-left", "border-radius", "box-shadow"])).toEqual({ "padding-top": "22px", "padding-left": "22px", "border-radius": "18px", "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  expect.soft(await style(page, ".sb-title", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "600" });
  expect.soft(await style(page, ".sb-desc", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13.5px", "line-height": "20.25px", color: MUTED, "margin-top": "6px" });
  await expect(page.locator(".sb-title")).toHaveText("Choose 3 students to keep");
  await expect(page.locator(".sb-desc")).toContainText("recorded your renewal with 3 seats. You have 6 students, so 3 will lose access on");
  expect.soft(await style(page, ".sb-filters", ["column-gap", "margin-top"])).toEqual({ "column-gap": "10px", "margin-top": "14px" });
  expect.soft(await style(page, ".sb-filters .cs-chip-on, .sb-filters .cs-chip", ["padding-top", "padding-left", "border-radius", "font-size"])).toEqual({ "padding-top": "8px", "padding-left": "14px", "border-radius": "999px", "font-size": "13px" });
  await expect(page.getByRole("button", { name: "Selected 3", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Not selected 3", exact: true })).toBeVisible();
  // table
  await expect(page.locator(".cs-row-keep.cs-th > div")).toHaveText(["", "Student", "Year", "Attended", "Certificates", "Skills added"]);
  expect.soft(await style(page, ".cs-row-keep.cs-th", ["column-gap", "padding-top", "padding-left", "font-size", "letter-spacing", "color", "background-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "18px", "font-size": "11px", "letter-spacing": "0.88px", color: MUTED, "background-color": BG });
  const rows = page.locator(".cs-row-keep:not(.cs-th)");
  await expect(rows).toHaveCount(6);
  expect.soft(await style(page, ".cs-row-keep.cs-row-sel", ["background-color", "font-size", "padding-top", "border-bottom-color"])).toEqual({ "background-color": TINT, "font-size": "13.5px", "padding-top": "12px", "border-bottom-color": BORDER });
  expect.soft(await style(page, ".cs-row-keep.cs-row-sel .cs-box", ["width", "height", "border-radius", "background-color", "border-top-color"])).toEqual({ width: "18px", height: "18px", "border-radius": "5px", "background-color": GREEN, "border-top-color": GREEN });
  expect.soft(await style(page, ".sb-name", ["font-weight"])).toEqual({ "font-weight": "700" });
  expect.soft(await style(page, ".sb-email", ["font-size", "color"])).toEqual({ "font-size": "12px", color: MUTED });
  await expect(page.locator(".cs-row-sel")).toHaveCount(3);
  // summary
  expect.soft(await style(page, ".sb-sum", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "24px", "padding-left": "24px", "border-radius": "18px" });
  await expect(page.locator(".sb-k")).toHaveText(["Current term", "New term", "Seats now", "Seats after renewal", "Students now", "To keep"]);
  await expect(page.locator(".sb-v").nth(5)).toHaveText("3 of 3");
  expect.soft(await style(page, ".sb-line", ["padding-top", "font-size", "border-top-color"], 1)).toEqual({ "padding-top": "10px", "font-size": "13.5px", "border-top-color": BORDER });
  expect.soft(await style(page, ".sb-btns", ["margin-top", "column-gap"])).toEqual({ "margin-top": "14px", "column-gap": "10px" });
  expect.soft(await style(page, ".sb-btns .one-btn:not(.one-btn-ghost)", ["height", "background-color", "color", ...Object.keys(BTN)])).toEqual({ height: "41px", "background-color": GREEN, color: WHITE, ...BTN });
  expect.soft(await style(page, ".sb-hint", ["font-size", "line-height", "margin-top", "color"])).toEqual({ "font-size": "12.5px", "line-height": "18.75px", "margin-top": "10px", color: MUTED });
  await expect(page.locator(".one-notice-warn b")).toHaveText("Students not kept");
  await page.screenshot({ path: "docs/shots/96-built.png", fullPage: true });
});

test("DSC-36 the choice: Confirm waits for exactly the seat count; save; confirm renews and shows Renewed", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: token(true), url: "http://localhost:3100" }]);
  await page.goto("/college/subscription");
  const confirm = page.getByRole("button", { name: "Confirm renewal" });
  await expect(confirm).toBeEnabled();
  await page.locator(".cs-row-sel .cs-box").first().click();
  await expect(page.locator(".sb-v").nth(5)).toHaveText("2 of 3");
  await expect(confirm).toBeDisabled();
  await page.getByRole("button", { name: "Save my choice" }).click();
  await expect(page.locator(".sb-ok")).toHaveText("Your choice is saved.");
  await page.getByPlaceholder("Search by name or email").fill("zzzz");
  await expect(page.getByText("No students match.")).toBeVisible();
  await page.getByPlaceholder("Search by name or email").fill("");
  await page.locator(".cs-row-keep:not(.cs-th):not(.cs-row-sel) .cs-box").first().click();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page.locator(".cs-state .one-eyebrow")).toHaveText("Renewed");
  await expect(page.locator(".cs-state")).toContainText("6 students keep access."); // all six still have access until the new term starts; only then do the 3 not kept drop out (DC-203)
  await page.screenshot({ path: "docs/shots/96b-built.png", fullPage: true });
});

test("DSC-36 Waiting when no renewal is recorded", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: token(false, "waiting"), url: "http://localhost:3100" }]);
  await page.goto("/college/subscription");
  await expect(page.locator(".one-eyebrow", { hasText: /^Waiting$/ })).toBeVisible();
  await expect(page.getByText("Your renewal is not recorded yet.")).toBeVisible();
});

for (const [state, eyebrow, title, body, shot] of [
  ["active", "Active", "Your chapter is active", /^Valid until \d{1,2} \w+ \d{4}\. Renewal is not due yet\.$/, "96c"],
  ["complimentary", "Complimentary", "Your chapter is complimentary", /^DOS Club has given your college this term at no cost\. Valid until \d{1,2} \w+ \d{4}\.$/, "96d"],
] as const) {
  test(`DSC-36 ${eyebrow}: the board 96 state card when nothing is due (DC-366)`, async ({ page, context }) => {
    await context.addCookies([{ name: "dos_session", value: token(false, state), url: "http://localhost:3100" }]);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/college/subscription");
    await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0); // the loading card has the same classes
    await expect(page.locator(".cs-state .one-eyebrow")).toHaveText(eyebrow);
    await expect(page.locator(".cs-state > div").nth(1)).toHaveText(title);
    await expect(page.locator(".cs-state p")).toHaveText(body);
    await expect(page.locator(".cs-state a, .cs-state button")).toHaveCount(0);
    expect.soft(await style(page, ".cs-state", ["padding-top", "padding-left", "border-radius", "background-color", "border-top-color"])).toEqual({ "padding-top": "18px", "padding-left": "18px", "border-radius": "18px", "background-color": WHITE, "border-top-color": BORDER });
    expect.soft(await style(page, ".cs-state .one-eyebrow", ["font-size", "color"])).toEqual({ "font-size": "11px", color: MUTED });
    expect.soft(await style(page, ".cs-state > div", ["font-size", "font-weight", "margin-top"], 1)).toEqual({ "font-size": "15px", "font-weight": "600", "margin-top": "8px" });
    expect.soft(await style(page, ".cs-state p", ["font-size", "color"])).toEqual({ "font-size": "13px", color: MUTED });
    await page.screenshot({ path: `docs/shots/${shot}-built.png`, fullPage: true });
  });
}
