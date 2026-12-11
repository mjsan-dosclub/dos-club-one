import { execSync } from "node:child_process";
import { createCipheriv, randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

// DSI-01 to DSI-03: the built first-time registration, seat invite and access-blocked pages against canvas boards 02, 05 and 06 (computed styles at 1280px) and the screenshots for docs/shots.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = () => JSON.parse(execSync("npx tsx e2e/ui-signin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/FIX:(.+)/)![1]!) as { sessionToken: string; inviteToken: string };
/** The same sealing the server uses for the one-shot note cookie (AES-256-GCM, key shared through playwright.config.ts as E2E_ENCRYPTION_KEY). */
const flash = (f: object) => {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", Buffer.from(process.env.E2E_ENCRYPTION_KEY!, "base64"), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(f), "utf8"), c.final()]);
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

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", GREEN = "rgb(47, 138, 54)", WHITE = "rgb(255, 255, 255)", RED = "rgb(192, 57, 43)";
const BTN = { "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-right": "20px", "padding-bottom": "11px", "padding-left": "20px", height: "41px", "border-top-width": "1px" };
const BTN_KEYS = Object.keys(BTN);
const SHADOW = "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px";
const url = "http://localhost:3100";
let fx: { sessionToken: string; inviteToken: string };

test.beforeAll(() => { fx = fixture(); });
test.beforeEach(async ({ page, context }) => {
  await context.clearCookies();
  await page.setViewportSize({ width: 1280, height: 900 });
});

test("DSI-01 First-time registration matches board 02 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_member_session", value: fx.sessionToken, url }]);
  await page.goto("/sign-in/first-time");
  await expect(page.getByText("Tell us about yourself")).toBeVisible();
  expect.soft(await style(page, ".one-header", ["padding-top", "padding-left", "border-bottom-color"])).toEqual({ "padding-top": "18px", "padding-left": "48px", "border-bottom-color": BORDER });
  expect.soft(await style(page, ".one-card", ["width", "padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow"])).toEqual({ width: "540px", "padding-top": "30px", "padding-left": "30px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": SHADOW });
  expect.soft(await style(page, ".one-card .one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".one-card .one-title", ["font-size", "font-weight", "margin-top", "margin-bottom"])).toEqual({ "font-size": "24px", "font-weight": "600", "margin-top": "6px", "margin-bottom": "4px" });
  expect.soft(await style(page, ".one-card .one-sub", ["font-size", "line-height", "color", "margin-bottom"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED, "margin-bottom": "18px" });
  expect.soft(await style(page, "form", ["row-gap"])).toEqual({ "row-gap": "16px" });
  expect.soft(await style(page, "form .one-grid-2", ["column-gap", "row-gap"])).toEqual({ "column-gap": "16px", "row-gap": "16px" });
  expect.soft(await style(page, "form label", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px" });
  expect.soft(await style(page, "form .one-req", ["color"])).toEqual({ color: RED });
  expect.soft(await style(page, "form .one-input", ["border-radius", "padding-top", "padding-left", "font-size", "border-top-color", "background-color"])).toEqual({ "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px", "border-top-color": BORDER, "background-color": WHITE });
  expect.soft(await style(page, "form .one-help", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "12px", color: MUTED, "margin-top": "5px" });
  expect.soft(await style(page, "form .one-check", ["column-gap", "font-size", "color", "line-height"])).toEqual({ "column-gap": "10px", "font-size": "12.5px", color: MUTED, "line-height": "18.125px" });
  expect.soft(await style(page, "form .one-check input", ["width", "height", "border-top-color", "border-radius", "margin-top"])).toEqual({ width: "16px", height: "16px", "border-top-color": MUTED, "border-radius": "4px", "margin-top": "1px" });
  expect.soft(await style(page, "form .one-btn", [...BTN_KEYS, "background-color", "color", "width"])).toEqual({ ...BTN, "background-color": GREEN, color: WHITE, width: "478px" });
  await page.screenshot({ path: "docs/shots/02-built.png", fullPage: true });
});

test("DSI-02 Seat invite matches board 05 at 1280px, with the different-account notice", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_flash", value: flash({ kind: "invite_mismatch", email: "meena.work@gmail.com" }), url }]);
  await page.goto(`/sign-in?invite=${fx.inviteToken}`);
  await expect(page.getByText("has reserved a seat for you")).toBeVisible();
  expect.soft(await style(page, ".one-invite", ["column-gap", "padding-top", "padding-left"])).toEqual({ "column-gap": "40px", "padding-top": "40px", "padding-left": "64px" });
  expect.soft(await style(page, ".one-invite .one-badge", ["font-size", "padding-top", "padding-left", "color", "background-color"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", color: "rgb(21, 147, 195)", "background-color": "rgb(227, 243, 250)" });
  expect.soft(await style(page, ".one-invite h1", ["font-size", "line-height", "letter-spacing", "font-weight", "margin-top"])).toEqual({ "font-size": "46px", "line-height": "49.68px", "letter-spacing": "-1.38px", "font-weight": "600", "margin-top": "0px" });
  expect.soft(await style(page, ".one-invite p", ["font-size", "line-height", "max-width", "margin-top", "color"])).toEqual({ "font-size": "16px", "line-height": "24.8px", "max-width": "460px", "margin-top": "16px", color: MUTED });
  expect.soft(await style(page, ".one-invite-panel", ["width", "padding-top", "padding-left", "border-radius", "box-shadow"])).toEqual({ width: "420px", "padding-top": "28px", "padding-left": "28px", "border-radius": "18px", "box-shadow": SHADOW });
  expect.soft(await style(page, ".one-invite-panel .one-eyebrow", ["font-size", "letter-spacing"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px" });
  expect.soft(await style(page, ".one-invite-panel .one-mono", ["font-size", "margin-top", "margin-bottom"])).toEqual({ "font-size": "14px", "margin-top": "6px", "margin-bottom": "18px" });
  expect.soft(await style(page, ".one-provider", ["padding-top", "padding-left", "border-radius", "font-size", "font-weight", "column-gap", "border-top-color", "background-color", "color"])).toEqual({ "padding-top": "12px", "padding-left": "18px", "border-radius": "999px", "font-size": "14px", "font-weight": "500", "column-gap": "12px", "border-top-color": BORDER, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".one-provider + .one-provider", ["margin-top"])).toEqual({ "margin-top": "0px" });
  expect.soft(await style(page, ".one-invite-panel form", ["row-gap"])).toEqual({ "row-gap": "10px" });
  expect.soft(await style(page, ".one-invite-panel .one-notice-danger", ["margin-top", "border-radius", "padding-top", "padding-left", "background-color", "column-gap"])).toEqual({ "margin-top": "0px", "border-radius": "14px", "padding-top": "12px", "padding-left": "14px", "background-color": "rgb(251, 231, 228)", "column-gap": "12px" });
  await page.screenshot({ path: "docs/shots/05-built.png", fullPage: true });
});

test("DSI-03 Access-blocked cards match board 06 at 1280px", async ({ page, context }) => {
  const CARD = ["width", "padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow"];
  const check = async () => {
    expect.soft(await style(page, ".one-card", CARD)).toEqual({ width: "540px", "padding-top": "26px", "padding-left": "26px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": SHADOW }); // 26px is the owner's state-card padding (DESIGN-SPEC), the board has 24px
    expect.soft(await style(page, ".one-card h3", ["font-size", "font-weight", "margin-top", "margin-bottom"])).toEqual({ "font-size": "19px", "font-weight": "600", "margin-top": "12px", "margin-bottom": "6px" });
    expect.soft(await style(page, ".one-card p", ["font-size", "line-height", "color"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED });
    expect.soft(await style(page, ".one-card .one-badge", ["font-size", "padding-top", "padding-left", "border-radius"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px" });
    expect.soft(await style(page, ".one-card .one-actions", ["margin-top", "column-gap"])).toEqual({ "margin-top": "16px", "column-gap": "10px" });
    expect.soft(await style(page, ".one-card .one-btn", [...BTN_KEYS, "background-color", "color"])).toEqual({ ...BTN, "background-color": GREEN, color: WHITE });
  };
  await page.goto("/sign-in/blocked"); // no note: the Account deactivated card
  await expect(page.getByText("Account deactivated")).toBeVisible();
  await check();
  await page.screenshot({ path: "docs/shots/06-built.png", fullPage: true });
  await context.addCookies([{ name: "dos_flash", value: flash({ kind: "chapter_not_started", chapter: "Sample College", at: "2027-01-01" }), url }]);
  await page.goto("/sign-in/blocked");
  await expect(page.getByText("Chapter not active")).toBeVisible();
  await check();
  expect.soft(await style(page, ".one-card .one-badge", ["color", "background-color"])).toEqual({ color: "rgb(183, 121, 31)", "background-color": "rgb(251, 241, 221)" });
  await context.addCookies([{ name: "dos_flash", value: flash({ kind: "chapter_expired" }), url }]);
  await page.goto("/sign-in/blocked");
  await expect(page.getByText("Chapter expired")).toBeVisible();
  await check();
  expect.soft(await style(page, ".one-card .one-badge", ["color", "background-color"])).toEqual({ color: RED, "background-color": "rgb(251, 231, 228)" });
});
