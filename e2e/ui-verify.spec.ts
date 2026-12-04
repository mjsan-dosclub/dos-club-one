import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-18: the public certificate verify page against board 59 (computed styles at 1280px, signed out) and the screenshot for docs/shots.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const ID = "OSF-7K4Q-9M2X-TD6B";
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", GREEN = "rgb(47, 138, 54)", GREEN_TINT = "rgb(230, 243, 231)", BG = "rgb(244, 247, 249)";

test.use({ storageState: { cookies: [], origins: [] } });

test("DSC-18 Verify page matches board 59 at 1280px", async ({ page }) => {
  execSync("npx tsx e2e/ui-verify-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/verify/${ID}`);
  await expect(page.getByText("MEENA RAMESH")).toBeVisible();
  expect.soft(await style(page, ".vf-header", ["padding-top", "padding-left", "background-color", "border-bottom-color"])).toEqual({ "padding-top": "18px", "padding-left": "48px", "background-color": "rgba(255, 255, 255, 0.92)", "border-bottom-color": BORDER });
  await expect(page.locator(".vf-nav span")).toHaveText(["EPISODES", "HOW IT WORKS", "HELP"]);
  expect.soft(await style(page, ".vf-nav", ["font-size", "letter-spacing", "column-gap", "color"])).toEqual({ "font-size": "12px", "letter-spacing": "0.96px", "column-gap": "26px", color: INK });
  expect.soft(await style(page, ".vf-signin", ["font-size", "font-weight", "border-radius", "padding-top", "padding-left", "background-color", "color"])).toEqual({ "font-size": "12.5px", "font-weight": "500", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px", "background-color": "rgb(255, 255, 255)", color: INK });
  expect.soft(await style(page, ".vf-dos-lg", ["width", "height", "font-size"])).toEqual({ width: "32px", height: "32px", "font-size": "11px" });
  expect.soft(await style(page, ".vf-card", ["width", "padding-top", "padding-left", "border-radius", "border-top-color"])).toEqual({ width: "560px", "padding-top": "34px", "padding-left": "34px", "border-radius": "18px", "border-top-color": BORDER });
  expect.soft(await style(page, ".vf-card .vf-dos", ["width", "height", "border-radius", "font-size", "font-weight", "color"])).toEqual({ width: "26px", height: "26px", "border-radius": "50%", "font-size": "9px", "font-weight": "700", color: "rgb(255, 255, 255)" });
  expect.soft(await style(page, ".vf-card .vf-word", ["font-size", "font-weight", "color"])).toEqual({ "font-size": "15px", "font-weight": "700", color: INK });
  expect.soft(await style(page, ".vf-pill", ["font-size", "color", "background-color", "border-radius", "padding-top", "padding-left"])).toEqual({ "font-size": "11px", color: GREEN, "background-color": GREEN_TINT, "border-radius": "999px", "padding-top": "4px", "padding-left": "10px" });
  expect.soft(await style(page, ".vf-id", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "12px", color: MUTED, "margin-top": "22px" });
  await expect(page.locator(".vf-id")).toHaveText(`CERTIFICATE ID ${ID}`);
  expect.soft(await style(page, ".vf-name", ["font-size", "font-weight", "margin-top", "margin-bottom"])).toEqual({ "font-size": "30px", "font-weight": "600", "margin-top": "6px", "margin-bottom": "2px" });
  await expect(page.locator(".vf-name")).toHaveText("MEENA RAMESH");
  await expect(page.locator(".vf-sub").first()).toHaveText("Open Source Friday Participation Certificate");
  expect.soft(await style(page, ".vf-rule", ["margin-top", "margin-bottom", "border-top-color", "border-top-width"])).toEqual({ "margin-top": "18px", "margin-bottom": "18px", "border-top-color": BORDER, "border-top-width": "1px" });
  expect.soft(await style(page, ".vf-grid", ["display", "column-gap", "row-gap"])).toEqual({ display: "grid", "column-gap": "16px", "row-gap": "16px" });
  await expect(page.locator(".vf-grid .vf-eyebrow")).toHaveText(["Episode", "Session date", "Session", "Issued"]);
  await expect(page.locator(".vf-grid .vf-val")).toHaveText(["EP 9021", "4 Dec 2026", "Your First Open Source Contribution", "5 Dec 2026"]);
  expect.soft(await style(page, ".vf-val", ["font-weight", "margin-top"])).toEqual({ "font-weight": "600", "margin-top": "2px" });
  expect.soft(await style(page, ".vf-speaker", ["background-color", "border-radius", "padding-top", "padding-left", "margin-top"])).toEqual({ "background-color": BG, "border-radius": "12px", "padding-top": "14px", "padding-left": "16px", "margin-top": "18px" });
  await expect(page.locator(".vf-speaker")).toContainText("Sample Speaker");
  await expect(page.locator(".vf-speaker")).toContainText("Software Engineer · Sample Company");
  await page.screenshot({ path: "docs/shots/59-built.png", fullPage: true });
});

test("DSC-18 an unknown certificate id shows the not-found card", async ({ page }) => {
  await page.goto("/verify/OSF-AAAA-AAAA-AAAA");
  await expect(page.getByText("We could not find this certificate")).toBeVisible();
});
