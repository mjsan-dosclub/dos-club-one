import { execSync } from "node:child_process";
import { createCipheriv, randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

// DSE-01 and DSE-02: the built Session detail (board 10) and the signed-in-on-another-device dialog (board 07) against their boards (computed styles at 1280px) and the screenshots for docs/shots.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = () => JSON.parse(execSync("npx tsx e2e/ui-session-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/FIX:(.+)/)![1]!) as { token: string; memberId: string; episodeId: number };
/** The same sealing the server uses for the takeover ticket (AES-256-GCM, key shared through playwright.config.ts as E2E_ENCRYPTION_KEY). */
const ticket = (memberId: string) => {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", Buffer.from(process.env.E2E_ENCRYPTION_KEY!, "base64"), iv);
  const ct = Buffer.concat([c.update(JSON.stringify({ m: memberId, exp: Date.now() + 300_000 }), "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), ct.toString("base64url")].join(".");
};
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
const SHADOW = "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px";
const CARD = ["border-radius", "border-top-color", "box-shadow", "padding-top", "padding-left"];
const CARD22 = { "border-radius": "18px", "border-top-color": BORDER, "box-shadow": SHADOW, "padding-top": "22px", "padding-left": "22px" };
const url = "http://localhost:3100";
let fx: { token: string; memberId: string; episodeId: number };

test.beforeAll(() => { fx = fixture(); });
test.beforeEach(async ({ page, context }) => {
  await context.clearCookies();
  await page.setViewportSize({ width: 1280, height: 900 });
});

test("DSE-01 Session detail matches board 10 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_member_session", value: fx.token, url }]);
  await page.goto(`/sessions/${fx.episodeId}`);
  await expect(page.getByRole("heading", { level: 1, name: /Reading real code/ })).toBeVisible();
  expect.soft(await style(page, ".one-app-main h1", ["font-size", "font-weight", "letter-spacing", "margin-top"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px", "margin-top": "0px" });
  expect.soft(await style(page, ".one-app-main h1 + p", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED, "margin-top": "4px" });
  expect.soft(await style(page, ".m-detail", ["column-gap", "margin-top", "grid-template-columns"])).toMatchObject({ "column-gap": "22px", "margin-top": "18px" });
  expect.soft(await style(page, ".m-detail .m-home-col", ["row-gap"])).toEqual({ "row-gap": "18px" });
  expect.soft(await style(page, ".m-detail .one-card", CARD)).toEqual(CARD22);
  expect.soft(await style(page, ".m-detail .one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".m-recap", ["font-size", "line-height", "margin-top", "color"])).toEqual({ "font-size": "14.5px", "line-height": "23.2px", "margin-top": "8px", color: INK });
  expect.soft(await style(page, ".m-detail .one-badge-ok", ["font-size", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: GREEN, "background-color": GREEN_TINT });
  expect.soft(await style(page, ".m-detail h3", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
  expect.soft(await style(page, ".m-detail .one-actions", ["column-gap", "row-gap"])).toEqual({ "column-gap": "8px", "row-gap": "8px" });
  expect.soft(await style(page, ".m-detail .one-actions .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".m-att-min", ["font-size", "font-weight", "margin-top", "margin-bottom"])).toEqual({ "font-size": "22px", "font-weight": "600", "margin-top": "6px", "margin-bottom": "6px" });
  expect.soft(await style(page, ".m-detail p.m-gap", ["margin-top"])).toEqual({ "margin-top": "14px" });
  expect.soft(await style(page, ".m-detail .one-actions", ["margin-top"])).toEqual({ "margin-top": "12px" });
  expect.soft(await style(page, ".m-detail .one-btn-block", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": GREEN, color: WHITE });
  expect.soft(await style(page, ".m-speaker", ["column-gap", "margin-top"])).toEqual({ "column-gap": "12px", "margin-top": "8px" });
  expect.soft(await style(page, ".m-speaker-av", ["width", "height", "border-radius", "font-size", "font-weight"])).toEqual({ width: "48px", height: "48px", "border-radius": "50%", "font-size": "16px", "font-weight": "700" });
  await page.screenshot({ path: "docs/shots/10-built.png", fullPage: true });
});

test("DSE-02 Signed in on another device dialog matches board 07 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_takeover", value: ticket(fx.memberId), url }]);
  await page.goto("/sign-in/other-device");
  await expect(page.getByText("You are signed in on another device")).toBeVisible();
  expect.soft(await style(page, ".one-scrim", ["background-color", "justify-content", "align-items"])).toEqual({ "background-color": "rgba(16, 34, 43, 0.45)", "justify-content": "center", "align-items": "center" });
  expect.soft(await style(page, ".one-dialog", ["width", "padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow"])).toEqual({ width: "480px", "padding-top": "28px", "padding-left": "28px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": SHADOW });
  expect.soft(await style(page, ".one-dialog .one-eyebrow", ["font-size", "letter-spacing", "text-transform"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase" });
  expect.soft(await style(page, ".one-dialog h2", ["font-size", "font-weight", "margin-top", "margin-bottom"])).toEqual({ "font-size": "22px", "font-weight": "600", "margin-top": "6px", "margin-bottom": "8px" });
  expect.soft(await style(page, ".one-dialog .one-sub", ["font-size", "line-height", "color", "margin-bottom"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED, "margin-bottom": "6px" });
  expect.soft(await style(page, ".one-device", ["background-color", "border-radius", "padding-top", "padding-left", "font-size", "margin-top", "margin-bottom"])).toEqual({ "background-color": BG, "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "13px", "margin-top": "14px", "margin-bottom": "14px" });
  expect.soft(await style(page, ".one-dialog .one-actions", ["column-gap", "margin-top"])).toEqual({ "column-gap": "10px", "margin-top": "0px" });
  expect.soft(await style(page, ".one-dialog .one-btn", [...BTN_KEYS, "background-color", "color"], 0)).toEqual({ ...BTN, "background-color": GREEN, color: WHITE });
  expect.soft(await style(page, ".one-dialog .one-btn", [...BTN_KEYS, "background-color", "color", "border-top-color"], 1)).toEqual({ ...BTN, "background-color": WHITE, color: INK, "border-top-color": BORDER });
  expect.soft(await style(page, ".one-dialog > p:last-child", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "12px", color: MUTED, "margin-top": "14px" });
  await page.screenshot({ path: "docs/shots/07-built.png", fullPage: true });
});

test("DSE-03 Certificates card (board 11): PDF, PNG and Add to LinkedIn on one row, board button size, three cards per row", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_member_session", value: fx.token, url }]);
  await page.goto("/certificates");
  await expect(page.locator(".m-cert")).toHaveCount(1);
  const tops = await page.evaluate(() => [...document.querySelectorAll(".m-cert-acts > a, .m-cert-acts summary")].map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(tops).toHaveLength(3);
  expect(new Set(tops).size).toBe(1); // same row
  expect.soft(await style(page, ".m-cert-acts summary", ["font-size", "font-weight", "letter-spacing", "padding-top", "padding-left", "border-radius", "background-color", "color"])).toEqual({ "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "padding-top": "11px", "padding-left": "20px", "border-radius": "999px", "background-color": GREEN, color: WHITE });
  expect.soft(await style(page, ".m-cert-acts", ["column-gap", "margin-top"])).toEqual({ "column-gap": "8px", "margin-top": "14px" });
  await page.screenshot({ path: "docs/shots/11-built-populated.png", fullPage: true });
});
