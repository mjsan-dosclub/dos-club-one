import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-19: the Super Admin Speakers list (board 29) at 1280px, computed styles copied from the board, plus the screenshot for docs/shots.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = () => {
  const out = execSync("npx tsx e2e/ui-speakers-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  return { token: out.match(/TOKEN:(\S+)/)![1]!, speaker: out.match(/SPEAKER:(\d+)/)![1]! };
};
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", GREEN = "rgb(47, 138, 54)", GREEN_TINT = "rgb(230, 243, 231)", BG = "rgb(244, 247, 249)", CHIP = "rgb(234, 240, 243)", WHITE = "rgb(255, 255, 255)";
const BTN = { "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px" };
const widths = (page: Page, sel: string) => page.evaluate((s) => Array.from(document.querySelector(s)!.children).map((e) => Math.round(e.getBoundingClientRect().width)), sel);

test("DSC-19 Speakers list matches board 29 at 1280px", async ({ page, context }) => {
  const { token } = fixture();
  await context.addCookies([{ name: "dos_session", value: token, url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/speakers");
  await expect(page.getByRole("heading", { level: 1, name: "Speakers" })).toBeVisible();
  expect.soft(await style(page, ".ops-pagehead h1", ["font-size", "font-weight", "letter-spacing"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px" });
  await expect(page.locator(".ops-pagehead .one-sub")).toHaveText("One record per speaker. A change here, including the photo, updates the home page, episodes, speakers page and registration panel. Speakers are never deleted; hide them from the website instead. Star a speaker to show them first (in random order) on the home page.");
  expect.soft(await style(page, ".ops-pagehead .one-sub", ["font-size", "line-height", "margin-top", "color"])).toEqual({ "font-size": "13px", "line-height": "19.5px", "margin-top": "4px", color: MUTED });
  expect.soft(await style(page, ".ops-pagehead .sp-new", ["height", ...Object.keys(BTN), "background-color", "color"])).toEqual({ height: "41px", ...BTN, "background-color": GREEN, color: WHITE });
  await expect(page.locator(".ops-pagehead .sp-new")).toHaveText("New speaker");
  const [h1, btn] = await Promise.all([page.locator(".ops-pagehead h1").boundingBox(), page.locator(".ops-pagehead .sp-new").boundingBox()]);
  expect(btn!.y).toBeLessThan(h1!.y + 60); // the button sits on the heading row, at the right edge (board 29)
  expect(Math.round(btn!.x + btn!.width)).toBe(1246);

  expect.soft(await style(page, ".sp-table", ["border-radius", "border-top-color", "border-top-width", "overflow-x", "background-color"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "border-top-width": "1px", "overflow-x": "hidden", "background-color": WHITE });
  expect.soft(await style(page, ".sp-th", ["display", "column-gap", "padding-top", "padding-left", "font-size", "letter-spacing", "text-transform", "color", "background-color", "border-bottom-color"])).toEqual({ display: "grid", "column-gap": "12px", "padding-top": "12px", "padding-left": "16px", "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED, "background-color": BG, "border-bottom-color": BORDER });
  await expect(page.locator(".sp-th > *")).toHaveText(["Photo", "Name", "Role", "Domains", "Website", ""]);
  expect(await widths(page, ".sp-th")).toEqual([77, 206, 232, 181, 103, 90]);
  expect.soft(await style(page, ".sp-row", ["column-gap", "padding-top", "padding-left", "font-size", "border-bottom-color", "align-items"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "16px", "font-size": "13.5px", "border-bottom-color": BORDER, "align-items": "center" });
  expect(await widths(page, ".sp-row")).toEqual([77, 206, 232, 181, 103, 90]);
  expect.soft(await style(page, ".sp-photo", ["width", "height", "border-radius", "font-size", "font-weight", "color"])).toEqual({ width: "40px", height: "40px", "border-radius": "50%", "font-size": "13px", "font-weight": "700", color: WHITE });
  await expect(page.locator(".sp-photo").first()).toHaveText("SS");
  expect.soft(await style(page, ".sp-name b", ["font-weight", "font-size"])).toEqual({ "font-weight": "700", "font-size": "13.5px" });
  await expect(page.locator(".sp-name b").first()).toHaveText("Mr. Sample Speaker");
  expect.soft(await style(page, ".sp-name", ["column-gap"])).toEqual({ "column-gap": "8px" });
  expect.soft(await style(page, ".spk-star-on svg", ["width", "height", "color"])).toEqual({ width: "16px", height: "16px", color: "rgb(224, 161, 0)" });
  expect.soft(await style(page, ".spk-star:not(.spk-star-on) svg", ["width", "height", "color"])).toEqual({ width: "18px", height: "18px", color: "rgb(154, 169, 177)" });
  await expect(page.locator(".sp-row").nth(0).locator("> div").nth(2)).toHaveText("Software Engineer, Sample Co");
  await expect(page.locator(".sp-row").nth(0).locator("> div").nth(3)).toHaveText("Open Source, Cloud");
  expect.soft(await style(page, ".sp-pill-on", ["font-size", "padding-top", "padding-left", "border-radius", "color", "background-color", "letter-spacing"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: GREEN, "background-color": GREEN_TINT, "letter-spacing": "0.33px" });
  expect.soft(await style(page, ".sp-pill-off", ["color", "background-color"])).toEqual({ color: MUTED, "background-color": CHIP });
  await expect(page.locator(".sp-pill-off")).toHaveText("Hidden");
  expect.soft(await style(page, ".sp-row .one-btn", ["height", "background-color", "color", ...Object.keys(BTN)])).toEqual({ height: "41px", "background-color": WHITE, color: INK, ...BTN });
  await page.screenshot({ path: "docs/shots/29-built.png", fullPage: true });
});

// DSC-20: the Edit speaker form (board 29b) at 1280px.
test("DSC-20 Edit speaker matches board 29b at 1280px", async ({ page, context }) => {
  const { token, speaker } = fixture();
  await context.addCookies([{ name: "dos_session", value: token, url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/speakers/${speaker}/edit?saved=updated`);
  await expect(page.getByRole("heading", { level: 1, name: "Edit Mr. Sample Speaker" })).toBeVisible();
  expect.soft(await style(page, ".sp-flash", ["background-color", "border-top-color", "border-radius", "padding-top", "padding-left", "font-size", "margin-bottom"])).toEqual({ "background-color": GREEN_TINT, "border-top-color": "rgba(47, 138, 54, 0.267)", "border-radius": "12px", "padding-top": "10px", "padding-left": "14px", "font-size": "13px", "margin-bottom": "14px" });
  await expect(page.locator(".sp-flash")).toHaveText("Speaker updated. Every page that shows this speaker now uses the new details.");
  expect.soft(await style(page, ".sp-form", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow", "background-color"])).toEqual({ "padding-top": "26px", "padding-left": "26px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px", "background-color": WHITE });
  expect.soft(await style(page, ".sp-photo-row", ["column-gap", "margin-bottom", "align-items"])).toEqual({ "column-gap": "16px", "margin-bottom": "18px", "align-items": "center" });
  expect.soft(await style(page, ".sp-photo-lg", ["width", "height", "border-radius", "font-size", "font-weight"])).toEqual({ width: "80px", height: "80px", "border-radius": "50%", "font-size": "26px", "font-weight": "700" });
  await expect(page.locator(".sp-photo-lg")).toHaveText("SS");
  await expect(page.locator(".sp-photo-row .one-btn")).toHaveText(["Choose photo", "Remove photo"]);
  expect.soft(await style(page, ".sp-photo-row .one-btn-link", ["color", "background-color", "border-top-color", "font-size", "font-weight", "border-radius", "padding-top", "padding-left"])).toEqual({ color: "rgb(21, 147, 195)", "background-color": "rgba(0, 0, 0, 0)", "border-top-color": "rgba(0, 0, 0, 0)", "font-size": "12.5px", "font-weight": "500", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px" });
  expect.soft((await style(page, "#sp-bio", ["height"]))["height"]).toBe((await style(page, "#sp-name", ["height"]))["height"]); // board 29b: the bio box is one input tall
  expect.soft(await style(page, ".sp-photo-row .one-btn-ghost", ["height", ...Object.keys(BTN), "background-color", "color"])).toEqual({ height: "41px", ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".sp-photo-note", ["font-size", "color"])).toEqual({ "font-size": "12px", color: MUTED });
  await expect(page.locator(".sp-photo-note")).toHaveText("JPEG, PNG or WebP. You crop it to a square.");
  expect.soft(await style(page, ".sp-fields", ["row-gap"])).toEqual({ "row-gap": "16px" });
  expect.soft(await style(page, ".sp-grid-hon", ["column-gap"])).toEqual({ "column-gap": "16px" });
  expect(await widths(page, ".sp-grid-hon")).toEqual([128, 786]);
  expect.soft(await style(page, ".sp-form label", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px" });
  expect.soft(await style(page, ".sp-opt", ["font-weight", "color"])).toEqual({ "font-weight": "400", color: MUTED });
  expect.soft(await style(page, ".sp-form .one-req", ["color"])).toEqual({ color: "rgb(192, 57, 43)" });
  expect.soft(await style(page, "#sp-name", ["border-top-color", "border-radius", "padding-top", "padding-left", "font-size", "background-color", "color"])).toEqual({ "border-top-color": BORDER, "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px", "background-color": WHITE, color: INK });
  await expect(page.locator("#sp-name")).toHaveValue("Sample Speaker");
  await expect(page.locator("#sp-bio")).toHaveAttribute("placeholder", "0 of 1200");
  await expect(page.locator("#sp-linkedin")).toHaveAttribute("placeholder", "https://www.linkedin.com/in/...");
  expect.soft(await style(page, ".sp-help", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "12px", color: MUTED, "margin-top": "5px" });
  expect.soft(await style(page, ".sp-domains legend", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "8px" });
  expect.soft(await style(page, ".sp-chips", ["column-gap", "row-gap"])).toEqual({ "column-gap": "8px", "row-gap": "8px" });
  expect.soft(await style(page, ".sp-chip:has(input:checked)", ["border-top-color", "border-radius", "padding-top", "padding-left", "font-size", "color", "background-color", "column-gap"])).toEqual({ "border-top-color": GREEN, "border-radius": "999px", "padding-top": "6px", "padding-left": "12px", "font-size": "13px", color: GREEN, "background-color": GREEN_TINT, "column-gap": "8px" });
  expect.soft(await style(page, ".sp-chip:not(:has(input:checked))", ["color", "background-color"])).toEqual({ color: INK, "background-color": WHITE });
  await expect(page.locator(".sp-chips .sp-chip")).toHaveCount(4);
  await expect(page.locator(".sp-chips .one-btn")).toHaveText("+ Add domain");
  expect.soft(await style(page, ".sp-show-box", ["width", "height", "border-radius", "background-color", "border-top-width"])).toEqual({ width: "16px", height: "16px", "border-radius": "4px", "background-color": GREEN, "border-top-width": "1px" });
  await expect(page.locator(".sp-show")).toHaveText("Show on the public website");
  expect.soft(await style(page, ".sp-actions", ["column-gap"])).toEqual({ "column-gap": "10px" });
  await expect(page.locator(".sp-actions .one-btn")).toHaveText(["Save speaker", "Cancel"]);
  expect.soft(await style(page, ".sp-actions .one-btn", ["height", ...Object.keys(BTN), "background-color", "color"])).toEqual({ height: "41px", ...BTN, "background-color": GREEN, color: WHITE });
  await page.screenshot({ path: "docs/shots/29b-built.png", fullPage: true });
});
