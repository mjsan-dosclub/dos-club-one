import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-17: the member Skills pages (My record, My profile, Career plan, Internships) against boards 44 to 47 (computed styles at 1280px) and the screenshots for docs/shots.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const token = () => execSync("npx tsx e2e/ui-skills-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", GREEN = "rgb(47, 138, 54)", GREEN_TINT = "rgb(230, 243, 231)", WHITE = "rgb(255, 255, 255)";
const BTN = { "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-right": "20px", "padding-bottom": "11px", "padding-left": "20px", height: "41px" };
const BTN_KEYS = Object.keys(BTN);
const CARD = (pad: string) => ({ "padding-top": pad, "padding-left": pad, "border-radius": "18px", "border-top-color": BORDER });

test.beforeEach(async ({ page, context }) => {
  await context.addCookies([{ name: "dos_member_session", value: token(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
});

async function head(page: Page, sub: string) {
  await expect(page.getByRole("heading", { level: 1, name: "Skills" })).toBeVisible();
  expect.soft(await style(page, "h1", ["font-size", "font-weight", "letter-spacing", "color"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px", color: INK });
  expect.soft(await style(page, ".m-skills-sub", ["font-size", "color", "margin-top", "margin-bottom"])).toEqual({ "font-size": "13px", color: MUTED, "margin-top": "4px", "margin-bottom": "18px" });
  await expect(page.locator(".m-skills-sub")).toHaveText(sub);
  expect.soft(await style(page, ".m-pills", ["column-gap", "padding-top", "padding-left", "border-radius", "border-top-color", "background-color"])).toEqual({ "column-gap": "4px", "padding-top": "4px", "padding-left": "4px", "border-radius": "999px", "border-top-color": BORDER, "background-color": WHITE });
  expect.soft(await style(page, ".m-pills a.m-pill-on", ["padding-top", "padding-left", "font-size", "font-weight", "color", "background-color", "border-radius"])).toEqual({ "padding-top": "8px", "padding-left": "16px", "font-size": "13px", "font-weight": "600", color: GREEN, "background-color": GREEN_TINT, "border-radius": "999px" });
  expect.soft(await style(page, ".m-pills a:not(.m-pill-on)", ["font-weight", "color"])).toEqual({ "font-weight": "500", color: MUTED });
}

test("DSC-17 My record matches board 44 at 1280px", async ({ page }) => {
  await page.goto("/student");
  await head(page, "Your skills, mapped to real roles. Keep them current to see your readiness.");
  expect.soft(await style(page, ".m-banner", ["padding-top", "padding-left", "border-radius", "column-gap", "color"])).toEqual({ "padding-top": "18px", "padding-left": "22px", "border-radius": "18px", "column-gap": "12px", color: WHITE });
  expect.soft(await style(page, ".m-banner-tag", ["font-size", "letter-spacing"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px" });
  expect.soft(await style(page, ".m-banner-text", ["font-size", "font-weight", "margin-top"])).toEqual({ "font-size": "20px", "font-weight": "600", "margin-top": "2px" });
  expect.soft(await style(page, ".m-banner .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".m-cols", ["column-gap", "row-gap"])).toEqual({ "column-gap": "20px", "row-gap": "20px" });
  expect.soft(await style(page, ".m-cols .one-card", ["padding-top", "padding-left", "border-radius", "border-top-color"])).toEqual(CARD("24px"));
  expect.soft(await style(page, ".m-cols .one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color", "display"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED, display: "block" });
  expect.soft(await style(page, ".m-sec-t", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "600" });
  expect.soft(await style(page, ".m-rows li", ["padding-top", "border-top-color", "column-gap"])).toEqual({ "padding-top": "12px", "border-top-color": BORDER, "column-gap": "12px" });
  expect.soft(await style(page, ".m-rows .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  await expect(page.getByText("Update my profile")).toHaveCount(0); // not on board 44 (DC-239)
  await expect(page.getByText("Developing")).toHaveCount(0);
  await page.screenshot({ path: "docs/shots/44-built.png", fullPage: true });
});

test("DSC-17 My profile matches board 45 at 1280px", async ({ page }) => {
  await page.goto("/student/profile");
  await head(page, "Everything here feeds your readiness and the roles we suggest.");
  expect.soft(await style(page, ".m-profile", ["column-gap"])).toEqual({ "column-gap": "20px" });
  expect.soft(await style(page, ".fold-list", ["padding-top", "padding-left", "border-radius", "border-top-color"])).toEqual(CARD("24px"));
  expect.soft(await style(page, ".fold-row", ["padding-top", "padding-bottom", "column-gap"])).toEqual({ "padding-top": "14px", "padding-bottom": "14px", "column-gap": "14px" });
  expect.soft(await style(page, ".fold-t", ["font-size", "font-weight"])).toEqual({ "font-size": "14.5px", "font-weight": "600" });
  expect.soft(await style(page, ".fold-row .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".fold-row .one-badge-warn", ["font-size", "padding-top", "padding-left", "color", "background-color"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", color: "rgb(183, 121, 31)", "background-color": "rgb(251, 241, 221)" });
  expect.soft(await style(page, ".profile-aside", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "22px", "padding-left": "22px", "border-radius": "18px" });
  await page.screenshot({ path: "docs/shots/45-built.png", fullPage: true });
});

test("DSC-17 Career plan matches board 46 at 1280px", async ({ page }) => {
  await page.goto("/student/career-plan");
  await head(page, "Pick a target role. We show what to learn next.");
  expect.soft(await style(page, ".cp-cols", ["column-gap"])).toEqual({ "column-gap": "20px" });
  expect.soft(await style(page, ".cp-col", ["row-gap"])).toEqual({ "row-gap": "20px" });
  expect.soft(await style(page, ".cp-card", ["padding-top", "padding-left", "border-radius", "border-top-color"])).toEqual(CARD("24px"));
  expect.soft(await style(page, ".cp-role-box", ["border-radius", "padding-top", "padding-left", "margin-top", "font-size", "border-top-color"])).toEqual({ "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "margin-top": "8px", "font-size": "14px", "border-top-color": BORDER });
  expect.soft(await style(page, ".cp-change", ["color"])).toEqual({ color: MUTED });
  const bar = await page.evaluate(() => { const m = document.querySelector(".cp-meter .meter") as HTMLElement; const f = m.firstElementChild as HTMLElement; return { h: getComputedStyle(m).height, bg: getComputedStyle(f).backgroundImage }; });
  expect.soft(bar.h).toBe("8px");
  expect.soft(bar.bg.indexOf("rgb(47, 138, 54)")).toBeGreaterThan(-1); // green first, then blue (board 46)
  expect.soft(bar.bg.indexOf("rgb(47, 138, 54)")).toBeLessThan(bar.bg.indexOf("rgb(21, 147, 195)"));
  expect.soft(await style(page, ".cp-meter", ["margin-top"])).toEqual({ "margin-top": "14px" });
  expect.soft(await style(page, ".cp-meter-sub", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "13px", color: MUTED, "margin-top": "6px" });
  expect.soft(await style(page, ".cp-gap", ["padding-top", "padding-bottom", "border-top-color", "column-gap"])).toEqual({ "padding-top": "11px", "padding-bottom": "11px", "border-top-color": BORDER, "column-gap": "12px" });
  expect.soft(await style(page, ".cp-gap-name", ["font-size"])).toEqual({ "font-size": "14px" });
  expect.soft(await style(page, ".cp-gap-sub", ["font-size", "color"])).toEqual({ "font-size": "12px", color: MUTED });
  expect.soft(await style(page, ".cp-gap .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".cp-steps li", ["padding-top", "column-gap", "font-size"])).toEqual({ "padding-top": "10px", "column-gap": "12px", "font-size": "13.5px" });
  expect.soft(await style(page, ".cp-dot", ["width", "height", "border-radius", "font-size", "background-color"])).toEqual({ width: "24px", height: "24px", "border-radius": "50%", "font-size": "12px", "background-color": BORDER });
  expect.soft(await style(page, ".cp-sessions", ["margin-top", "font-size", "line-height"])).toEqual({ "margin-top": "8px", "font-size": "13.5px", "line-height": "22.95px" });
  await page.screenshot({ path: "docs/shots/46-built.png", fullPage: true });
});

test("DSC-17 Internships matches board 47 at 1280px", async ({ page }) => {
  await page.goto("/student/internships");
  await head(page, "Your internship program with DOS Club.");
  await expect(page.getByTestId("my-program")).toContainText("Mentor: Sample Mentor");
  await expect(page.getByTestId("my-program")).toContainText("Week 6 of 12");
  expect.soft(await style(page, ".ip-cols", ["column-gap"])).toEqual({ "column-gap": "20px" });
  expect.soft(await style(page, ".ip-cols > .one-card", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "24px", "padding-left": "24px", "border-radius": "18px" });
  expect.soft(await style(page, ".ip-title", ["font-size", "font-weight", "margin-top", "margin-bottom"])).toEqual({ "font-size": "20px", "font-weight": "600", "margin-top": "6px", "margin-bottom": "6px" });
  expect.soft(await style(page, ".ip-meter", ["margin-top", "margin-bottom"])).toEqual({ "margin-top": "12px", "margin-bottom": "12px" });
  expect.soft(await style(page, ".ip-sub-t", ["font-size", "font-weight", "margin-top", "margin-bottom"])).toEqual({ "font-size": "15px", "font-weight": "600", "margin-top": "16px", "margin-bottom": "6px" });
  expect.soft(await style(page, ".ip-row", ["padding-top", "border-top-color", "font-size"])).toEqual({ "padding-top": "10px", "border-top-color": BORDER, "font-size": "13.5px" });
  expect.soft(await style(page, ".ip-row .one-badge-ok", ["color", "background-color"])).toEqual({ color: GREEN, "background-color": GREEN_TINT });
  expect.soft(await style(page, ".ip-row .one-badge-info", ["color", "background-color"])).toEqual({ color: "rgb(21, 147, 195)", "background-color": "rgb(227, 243, 250)" });
  expect.soft(await style(page, ".ip-submit", ["margin-top"])).toEqual({ "margin-top": "12px" });
  expect.soft(await style(page, ".ip-submit .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": GREEN, color: WHITE });
  expect.soft(await style(page, ".ip-cols > .one-card:nth-child(2)", ["padding-top", "padding-left"])).toEqual({ "padding-top": "22px", "padding-left": "22px" });
  await expect(page.getByRole("button", { name: "Submit week 6 report" })).toBeVisible();
  await page.screenshot({ path: "docs/shots/47-built.png", fullPage: true });
});
