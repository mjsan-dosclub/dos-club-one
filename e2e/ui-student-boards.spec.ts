import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSS-01 to DSS-07: built student pages against boards 09, 11, 12, 69, 70, 71, 72, 73 and 74 (computed styles at 1280px), plus the screenshots for docs/shots.
// Boards 10 (event detail) needs an event, a registration and a recap in the OSF tables, which the fixture does not create: not covered here.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const run = (cmd: string) => execSync(cmd, { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
const token = () => {
  const t = run("npx tsx e2e/ui-notifications-fixture.ts").match(/TOKEN:(\S+)/)![1]!;
  run("npx tsx e2e/ui-zing-fixture.ts");
  return t;
};
const hackId = () => run(`psql "${TEST_DB}" -Atc "select id from one.hackathon_events where state='APPROVED' order by id limit 1"`).trim();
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
const GREEN_TINT = "rgb(230, 243, 231)";
const H1 = { "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px", color: INK };
const H1_LG = { "font-size": "32px", "font-weight": "600", "letter-spacing": "-0.8px", color: INK };

test.beforeEach(async ({ page, context }) => {
  await context.addCookies([{ name: "dos_member_session", value: token(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
});

test("DSS-01 Aha picks matches board 69 at 1280px", async ({ page }) => {
  await page.goto("/zing");
  await expect(page.getByRole("heading", { level: 1, name: "Find your zing" })).toBeVisible();
  expect.soft(await style(page, ".zing-head h1", ["font-size", "font-weight", "letter-spacing", "color"])).toEqual(H1);
  expect.soft(await style(page, ".zing-grid", ["column-gap", "row-gap"])).toEqual({ "column-gap": "16px", "row-gap": "16px" });
  expect.soft(await style(page, ".zing-tile", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "18px", "padding-left": "18px", "border-radius": "18px" });
  expect.soft(await style(page, ".zing-banner", ["height", "border-radius"])).toEqual({ height: "84px", "border-radius": "12px" });
  expect.soft(await style(page, ".zing-tile-title", ["font-size", "font-weight"])).toEqual({ "font-size": "16px", "font-weight": "600" });
  expect.soft(await style(page, ".zing-tile-org", ["font-size", "line-height", "color"])).toEqual({ "font-size": "12.5px", "line-height": "18.75px", color: MUTED });
  expect.soft(await style(page, ".zing-tabs a[aria-current]", ["font-size", "font-weight", "color", "padding-top", "padding-left"])).toEqual({ "font-size": "13.5px", "font-weight": "600", color: GREEN, "padding-top": "10px", "padding-left": "18px" });
  expect.soft(await style(page, ".zing-save", ["width", "height", "border-radius"])).toEqual({ width: "40px", height: "40px", "border-radius": "50%" });
  await page.screenshot({ path: "docs/shots/69-built.png", fullPage: true });
});

test("DSS-02 Find your team and Connect safely match boards 72 and 73 at 1280px", async ({ page }) => {
  await page.goto("/zing/team");
  await expect(page.getByRole("heading", { level: 1, name: "Find your team" })).toBeVisible();
  expect.soft(await style(page, ".zing-head h1", ["font-size", "font-weight", "letter-spacing", "color"])).toEqual(H1);
  await page.screenshot({ path: "docs/shots/72-built.png", fullPage: true });
  await page.goto("/zing/connect");
  await expect(page.getByRole("heading", { level: 1, name: "Connect safely" })).toBeVisible();
  // My network (owner, 16 Dec 2026, DC-359): its own tab; the page is the current one there and Find your team is not
  const tabs = page.getByRole("navigation", { name: "Hackathons sections" }).getByRole("link");
  await expect(tabs).toHaveText(["Aha picks", "Find your team", "My network", "Saved and alerts", "Zing profile"]);
  await expect(page.getByRole("link", { name: "My network" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "Find your team" })).not.toHaveAttribute("aria-current", "page");
  expect.soft(await style(page, ".zing-head h1", ["font-size", "font-weight", "letter-spacing", "color"])).toEqual(H1);
  expect.soft(await style(page, ".zing-grid-18", ["column-gap"])).toEqual({ "column-gap": "18px" });
  await page.screenshot({ path: "docs/shots/73-built.png", fullPage: true });
});

test("DSS-03 Saved and alerts matches board 74 at 1280px", async ({ page }) => {
  await page.goto("/zing/saved");
  await expect(page.getByRole("heading", { level: 1, name: "Saved and alerts" })).toBeVisible();
  expect.soft(await style(page, ".zing-head h1", ["font-size", "font-weight", "letter-spacing", "color"])).toEqual(H1);
  expect.soft(await style(page, ".zing-saved", ["column-gap"])).toEqual({ "column-gap": "22px" });
  expect.soft(await style(page, ".zing-card-24", ["padding-top", "padding-left"])).toEqual({ "padding-top": "24px", "padding-left": "24px" });
  expect.soft(await style(page, ".zing-saved-row", ["padding-top", "border-top-width", "border-top-color", "justify-content"])).toEqual({ "padding-top": "12px", "border-top-width": "1px", "border-top-color": BORDER, "justify-content": "space-between" });
  expect.soft(await style(page, ".zing-saved-t", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
  expect.soft(await style(page, ".zing-saved-d", ["font-size", "color"])).toEqual({ "font-size": "12.5px", color: MUTED });
  expect.soft(await style(page, ".zing-follow-chip-on", ["padding-top", "padding-left", "border-radius", "font-size", "font-weight", "color", "background-color"])).toEqual({ "padding-top": "8px", "padding-left": "14px", "border-radius": "999px", "font-size": "13px", "font-weight": "600", color: GREEN, "background-color": GREEN_TINT });
  await page.screenshot({ path: "docs/shots/74-built.png", fullPage: true });
});

test("DSS-04 Zing profile matches board 70 at 1280px", async ({ page }) => {
  await page.goto("/zing/profile");
  await expect(page.getByRole("heading", { level: 1, name: "Your zing profile" })).toBeVisible();
  expect.soft(await style(page, ".zing-head h1", ["font-size", "font-weight", "letter-spacing", "color"])).toEqual(H1);
  expect.soft(await style(page, ".zing-pf", ["column-gap"])).toEqual({ "column-gap": "22px" });
  expect.soft(await style(page, ".zing-pf-main", ["row-gap"])).toEqual({ "row-gap": "16px" });
  expect.soft(await style(page, ".zing-pf-card", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "24px", "padding-left": "24px", "border-radius": "18px" });
  expect.soft(await style(page, ".zing-pf-t", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "600" });
  expect.soft(await style(page, ".zing-pf-sub", ["font-size", "line-height", "color"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED });
  expect.soft(await style(page, ".zing-pick-chip input:not(:checked) + span", ["padding-top", "padding-left", "border-radius", "font-size", "font-weight", "color"])).toEqual({ "padding-top": "8px", "padding-left": "14px", "border-radius": "999px", "font-size": "13px", "font-weight": "500", color: INK });
  expect.soft(await style(page, ".zing-pick-chip input:checked + span", ["font-weight", "color", "background-color"])).toEqual({ "font-weight": "600", color: GREEN, "background-color": GREEN_TINT });
  expect.soft(await style(page, ".zing-pf .zing-input", ["border-radius", "padding-top", "padding-left", "font-size", "border-top-color"])).toEqual({ "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px", "border-top-color": BORDER });
  expect.soft(await style(page, ".zing-consent", ["border-radius", "padding-top", "border-top-color"])).toEqual({ "border-radius": "14px", "padding-top": "14px", "border-top-color": BORDER });
  expect.soft(await style(page, ".zing-consent-box", ["width", "height", "border-radius"])).toEqual({ width: "18px", height: "18px", "border-radius": "5px" });
  await page.screenshot({ path: "docs/shots/70-built.png", fullPage: true });
});

test("DSS-05 Hackathon plan matches board 71 at 1280px", async ({ page }) => {
  await page.goto(`/zing/plan/${hackId()}`);
  await expect(page.locator(".zing-pl-title")).toBeVisible();
  expect.soft(await style(page, ".zing-two", ["column-gap"])).toEqual({ "column-gap": "22px" });
  expect.soft(await style(page, ".zing-pl-col", ["row-gap"])).toEqual({ "row-gap": "16px" });
  expect.soft(await style(page, ".zing-pl-hero", ["padding-top", "padding-left"])).toEqual({ "padding-top": "26px", "padding-left": "26px" });
  expect.soft(await style(page, ".zing-banner-hero", ["height", "border-radius"])).toEqual({ height: "150px", "border-radius": "12px" });
  expect.soft(await style(page, ".zing-pl-title", ["font-size", "font-weight", "letter-spacing", "color"])).toEqual(H1);
  expect.soft(await style(page, ".zing-facts-18", ["column-gap", "margin-top"])).toEqual({ "column-gap": "18px", "margin-top": "20px" });
  expect.soft(await style(page, ".zing-facts-18 dd", ["font-size", "font-weight", "margin-top"])).toEqual({ "font-size": "14px", "font-weight": "600", "margin-top": "4px" });
  expect.soft(await style(page, ".zing-mode", ["border-radius", "padding-top", "border-top-color"])).toEqual({ "border-radius": "14px", "padding-top": "12px", "border-top-color": BORDER });
  expect.soft(await style(page, ".zing-pl-next", ["font-size", "font-weight", "margin-top"])).toEqual({ "font-size": "15px", "font-weight": "600", "margin-top": "6px" });
  expect.soft(await style(page, ".zing-pl-btns", ["row-gap"])).toEqual({ "row-gap": "10px" });
  await page.screenshot({ path: "docs/shots/71-built.png", fullPage: true });
});

test("DSS-06 Events, Certificates and Tips titles match boards 09, 11 and 12 at 1280px", async ({ page }) => {
  await page.goto("/sessions");
  expect.soft(await style(page, "h1", ["font-size", "font-weight", "letter-spacing", "color"])).toEqual(H1_LG);
  await page.screenshot({ path: "docs/shots/09-built.png", fullPage: true });
  await page.goto("/certificates");
  expect.soft(await style(page, "h1", ["font-size", "font-weight", "letter-spacing", "color"])).toEqual(H1_LG);
  expect.soft(await style(page, "h1 + p", ["font-size", "margin-top", "color"])).toEqual({ "font-size": "13px", "margin-top": "4px", color: MUTED });
  await page.screenshot({ path: "docs/shots/11-built.png", fullPage: true });
  await page.goto("/community");
  expect.soft(await style(page, "h1", ["font-size", "font-weight", "letter-spacing", "color"])).toEqual(H1);
  await page.screenshot({ path: "docs/shots/12-built.png", fullPage: true });
});
