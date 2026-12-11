import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { freshCode, manualKey } from "./util";

// DSA-01 to DSA-03: the private admin sign-in pages against canvas boards 15, 16, 17 and 18 (computed styles at 1280px) and the screenshots for docs/shots.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", GREEN = "rgb(47, 138, 54)", WHITE = "rgb(255, 255, 255)", BG = "rgb(244, 247, 249)", RED = "rgb(192, 57, 43)", BLUE = "rgb(21, 147, 195)";
const BTN = { "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-right": "20px", "padding-bottom": "11px", "padding-left": "20px", height: "41px", "border-top-width": "1px" };
const BTN_KEYS = Object.keys(BTN);
const CARD = ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow", "width"];
const CARD_BASE = { "padding-top": "32px", "padding-left": "32px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" };

const email = `e2e-dsa-${randomBytes(3).toString("hex")}@example.test`;
const password = randomBytes(12).toString("base64url");

test.beforeAll(() => {
  execSync(`npx tsx scripts/create-super-admin.ts --email ${email} --name "E2E DSA" --role ADMIN`, { env: { ...process.env, DATABASE_URL: TEST_DB, ADMIN_INITIAL_PASSWORD: password }, stdio: "pipe" });
});

async function passwordStep(page: Page) {
  const origin = new URL(page.url() === "about:blank" ? "http://localhost:3100" : page.url()).origin;
  const res = await page.request.post(`${origin}/api/auth/login`, { data: { email, password }, headers: { origin } });
  expect(res.status(), "password step").toBe(200);
  await page.goto(((await res.json()) as { next: string }).next);
}

test.describe.configure({ mode: "serial" });
test.beforeEach(async ({ page, context }) => {
  await context.clearCookies();
  await page.setViewportSize({ width: 1280, height: 900 });
});

test("DSA-01 College admin sign-in matches board 15 at 1280px", async ({ page }) => {
  await page.goto("/college/sign-in");
  await expect(page.getByText("College admin sign-in")).toBeVisible();
  expect.soft(await style(page, "form.one-card", CARD)).toEqual({ ...CARD_BASE, width: "470px" });
  expect.soft(await style(page, "form .one-badge", ["font-size", "padding-top", "padding-left", "border-radius", "color", "background-color", "letter-spacing"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: MUTED, "background-color": "rgb(234, 240, 243)", "letter-spacing": "0.33px" });
  expect.soft(await style(page, "form .one-title", ["font-size", "font-weight", "margin-top"])).toEqual({ "font-size": "24px", "font-weight": "600", "margin-top": "0px" });
  expect.soft(await style(page, "form .one-sub", ["font-size", "color", "margin-top", "line-height"])).toEqual({ "font-size": "13px", color: MUTED, "margin-top": "4px", "line-height": "19.5px" });
  expect.soft(await style(page, "form .one-stack", ["row-gap", "margin-top"])).toEqual({ "row-gap": "16px", "margin-top": "18px" });
  expect.soft(await style(page, "form label", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px" });
  expect.soft(await style(page, "form .one-req", ["color"])).toEqual({ color: RED });
  expect.soft(await style(page, "form .one-input", ["border-radius", "padding-top", "padding-left", "font-size", "border-top-color", "background-color"])).toEqual({ "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px", "border-top-color": BORDER, "background-color": WHITE });
  await page.getByLabel(/Username/).fill("someone@example.test");
  await page.getByLabel(/Password/).fill("a-long-throwaway-password");
  expect.soft(await style(page, "form .one-btn", [...BTN_KEYS, "background-color", "color", "width"])).toEqual({ ...BTN, "background-color": GREEN, color: WHITE, width: "404px" });
  expect.soft(await style(page, "form .one-notice", ["margin-top", "border-radius", "padding-top", "padding-left", "background-color", "column-gap"])).toEqual({ "margin-top": "0px", "border-radius": "14px", "padding-top": "12px", "padding-left": "14px", "background-color": "rgb(227, 243, 250)", "column-gap": "12px" });
  expect.soft(await style(page, "form .one-notice .one-notice-icon", ["width", "height", "border-radius", "background-color", "font-size"])).toEqual({ width: "22px", height: "22px", "border-radius": "50%", "background-color": BLUE, "font-size": "13px" });
  expect.soft(await style(page, "form .one-notice b", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
  expect.soft(await style(page, "form .one-notice span:not(.one-notice-icon)", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "13px", color: MUTED, "margin-top": "2px" });
  await page.screenshot({ path: "docs/shots/15-built.png", fullPage: true });
});

test("DSA-02 Set up two-step (board 17) and Save your recovery codes (board 18) match their boards at 1280px", async ({ page }) => {
  await passwordStep(page);
  await expect(page).toHaveURL(/\/enrol-2fa$/);
  const key = await manualKey(page);
  expect.soft(await style(page, "form.one-card", CARD)).toEqual({ ...CARD_BASE, width: "560px" });
  expect.soft(await style(page, "form .one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, "form .one-title", ["font-size", "font-weight", "margin-top", "margin-bottom"])).toEqual({ "font-size": "24px", "font-weight": "600", "margin-top": "6px", "margin-bottom": "4px" });
  expect.soft(await style(page, "form .one-sub", ["font-size", "color", "margin-bottom", "line-height"])).toEqual({ "font-size": "13px", color: MUTED, "margin-bottom": "16px", "line-height": "19.5px" });
  expect.soft(await style(page, ".one-qr", ["width", "height", "border-radius", "border-top-color"])).toEqual({ width: "150px", height: "150px", "border-radius": "12px", "border-top-color": BORDER });
  expect.soft(await style(page, ".one-qr + div", ["font-size", "line-height"])).toEqual({ "font-size": "13.5px", "line-height": "21.6px" });
  expect.soft(await style(page, ".one-key", ["font-size", "padding-top", "padding-left", "border-radius", "background-color"])).toEqual({ "font-size": "12.5px", "padding-top": "3px", "padding-left": "8px", "border-radius": "6px", "background-color": BG });
  expect.soft(await style(page, "form .one-field", ["margin-top"])).toEqual({ "margin-top": "18px" });
  expect.soft(await style(page, "form label", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px" });
  expect.soft(await style(page, "form .one-input", ["border-radius", "padding-top", "padding-left", "font-size", "border-top-color"])).toEqual({ "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px", "border-top-color": BORDER });
  expect.soft(await style(page, "form .one-help", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "12px", color: MUTED, "margin-top": "5px" });
  expect.soft(await style(page, "form .one-input", ["font-family"])).toEqual({ "font-family": expect.stringContaining("Space Grotesk") });
  await page.getByLabel("Enter the 6-digit code to confirm").fill("123456");
  expect.soft(await style(page, "form .one-btn", [...BTN_KEYS, "background-color", "color", "width", "margin-top"])).toEqual({ ...BTN, "background-color": GREEN, color: WHITE, width: "494px", "margin-top": "16px" });
  await page.screenshot({ path: "docs/shots/17-built.png", fullPage: true });

  await page.getByLabel("Enter the 6-digit code to confirm").fill(await freshCode(key));
  await page.getByRole("button", { name: "Confirm and continue" }).click();
  await expect(page.getByTestId("recovery-codes").locator("li")).toHaveCount(10);
  expect.soft(await style(page, ".one-card", CARD)).toEqual({ ...CARD_BASE, width: "520px" });
  expect.soft(await style(page, ".one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".one-title", ["font-size", "font-weight", "margin-top", "margin-bottom"])).toEqual({ "font-size": "24px", "font-weight": "600", "margin-top": "6px", "margin-bottom": "4px" });
  expect.soft(await style(page, ".one-codegrid", ["column-gap", "row-gap", "margin-top", "margin-bottom", "font-size", "grid-template-columns"])).toMatchObject({ "column-gap": "8px", "row-gap": "8px", "margin-top": "14px", "margin-bottom": "14px", "font-size": "14px" });
  expect.soft(await style(page, ".one-codegrid li", ["padding-top", "padding-left", "border-radius", "background-color"])).toEqual({ "padding-top": "8px", "padding-left": "12px", "border-radius": "8px", "background-color": BG });
  expect.soft(await style(page, ".one-card .one-actions .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".one-check", ["column-gap", "font-size", "color", "margin-top", "margin-bottom"])).toEqual({ "column-gap": "10px", "font-size": "12.5px", color: MUTED, "margin-top": "16px", "margin-bottom": "16px" });
  expect.soft(await style(page, ".one-check input", ["width", "height"])).toEqual({ width: "16px", height: "16px" });
  expect.soft(await style(page, ".one-check input", ["border-top-width", "border-top-color", "border-radius"])).toEqual({ "border-top-width": "1px", "border-top-color": MUTED, "border-radius": "4px" });
  await page.getByLabel("I have saved these codes").check();
  expect.soft(await style(page, ".one-card > .one-btn-block", [...BTN_KEYS, "background-color", "color", "width"])).toEqual({ ...BTN, "background-color": GREEN, color: WHITE, width: "454px" });
  await page.screenshot({ path: "docs/shots/18-built.png", fullPage: true });
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("DSA-03 Enter your 6-digit code matches board 16 at 1280px, with the wrong-code state", async ({ page, context }) => {
  await passwordStep(page);
  await expect(page).toHaveURL(/\/login\/totp$/);
  expect.soft(await style(page, "form.one-card", CARD)).toEqual({ ...CARD_BASE, width: "470px" });
  expect.soft(await style(page, "form .one-badge", ["font-size", "padding-top", "padding-left", "color", "background-color"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", color: MUTED, "background-color": "rgb(234, 240, 243)" });
  expect.soft(await style(page, "form .one-title", ["font-size", "font-weight"])).toEqual({ "font-size": "24px", "font-weight": "600" });
  expect.soft(await style(page, "form .one-sub", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "13px", color: MUTED, "margin-top": "4px" });
  expect.soft(await style(page, "form .one-stack", ["row-gap", "margin-top"])).toEqual({ "row-gap": "16px", "margin-top": "18px" });
  expect.soft(await style(page, ".one-boxes", ["column-gap", "justify-content"])).toEqual({ "column-gap": "10px", "justify-content": "center" });
  expect.soft(await style(page, ".one-box", ["width", "height", "border-radius", "border-top-color", "font-size", "background-color", "font-family"])).toMatchObject({ width: "48px", height: "56px", "border-radius": "12px", "border-top-color": BORDER, "font-size": "22px", "background-color": WHITE });
  await page.getByLabel("6-digit code").fill("123456");
  expect.soft(await style(page, "form .one-btn", [...BTN_KEYS, "background-color", "color", "width"], 0)).toEqual({ ...BTN, "background-color": GREEN, color: WHITE, width: "404px" });
  expect.soft(await style(page, "form a.one-btn-link", [...BTN_KEYS, "background-color", "color", "width"])).toEqual({ ...BTN, "background-color": "rgba(0, 0, 0, 0)", color: BLUE, width: "404px" });
  expect.soft(await style(page, "form .one-notice-warn", ["margin-top", "border-radius", "padding-top", "padding-left", "background-color", "column-gap"])).toEqual({ "margin-top": "0px", "border-radius": "14px", "padding-top": "12px", "padding-left": "14px", "background-color": "rgb(251, 241, 221)", "column-gap": "12px" });
  expect.soft(await style(page, "form .one-notice-warn .one-notice-icon", ["width", "height", "background-color"])).toEqual({ width: "22px", height: "22px", "background-color": "rgb(183, 121, 31)" });
  expect.soft(await style(page, "form .one-notice-warn b", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
  // the wrong-code state: red last box and the message
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.locator(".one-box-error").first()).toBeVisible();
  expect.soft(await style(page, ".one-box", ["border-top-color"], 5)).toEqual({ "border-top-color": RED });
  expect.soft(await style(page, "form .one-error", ["font-size", "color", "text-align"])).toEqual({ "font-size": "12.5px", color: RED, "text-align": "center" });
  await page.screenshot({ path: "docs/shots/16-built.png", fullPage: true });
  await context.clearCookies();
});
