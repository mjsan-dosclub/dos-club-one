import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-21: the Super Admin Speaker pitches list with the details card (board 30) and the thank-you confirmation (board 30b) at 1280px.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = () => execSync("npx tsx e2e/ui-pitches-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", BG = "rgb(244, 247, 249)", WHITE = "rgb(255, 255, 255)", BLUE = "rgb(21, 147, 195)";
const BTN = { "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px" };
const widths = (page: Page, sel: string) => page.evaluate((s) => Array.from(document.querySelector(s)!.children).map((e) => Math.round(e.getBoundingClientRect().width)), sel);

test("DSC-21 Speaker pitches matches boards 30 and 30b at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1250 });
  await page.goto("/pitches?status=all&open=900001");
  await expect(page.getByRole("heading", { level: 1, name: "Speaker pitches" })).toBeVisible();
  expect.soft(await style(page, ".ops-pagehead h1", ["font-size", "font-weight", "letter-spacing"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px" });
  await expect(page.locator(".ops-pagehead .one-sub")).toHaveText("Enquiries from the Speak at OSF form.");
  await expect(page.locator(".ops-pagehead .one-btn")).toHaveText(["Refresh", "Trash"]);
  expect.soft(await style(page, ".ops-pagehead .one-btn", ["height", ...Object.keys(BTN), "background-color", "color", "border-top-color"])).toEqual({ height: "41px", ...BTN, "background-color": WHITE, color: INK, "border-top-color": BORDER });

  expect.soft(await style(page, ".pt-table", ["border-radius", "border-top-color", "overflow-x", "background-color"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "overflow-x": "hidden", "background-color": WHITE });
  expect.soft(await style(page, ".pt-th", ["display", "column-gap", "padding-top", "padding-left", "font-size", "letter-spacing", "text-transform", "color", "background-color", "border-bottom-color"])).toEqual({ display: "grid", "column-gap": "12px", "padding-top": "12px", "padding-left": "16px", "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED, "background-color": BG, "border-bottom-color": BORDER });
  await expect(page.locator(".pt-th > div")).toHaveText(["S.No.", "Full name", "Role and company", "Domain", "Status", "Actions"]);
  expect(await widths(page, ".pt-th")).toEqual([58, 204, 175, 175, 131, 146]);
  expect.soft(await style(page, ".pt-row", ["column-gap", "padding-top", "padding-left", "font-size", "border-bottom-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "16px", "font-size": "13.5px", "border-bottom-color": BORDER });
  await expect(page.locator(".pt-row").first().locator("> div")).toHaveText(["1", "Pitch A", "Engineer, Co A", "Open Source", "New", "OpenMove to trash"]);
  expect.soft(await style(page, ".pt-row b", ["font-weight", "font-size"])).toEqual({ "font-weight": "700", "font-size": "13.5px" });
  expect.soft(await style(page, ".pt-pill", ["font-size", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: BLUE, "background-color": "rgb(227, 243, 250)" });
  expect.soft(await style(page, ".pt-pill", ["color", "background-color"], 1)).toEqual({ color: "rgb(183, 121, 31)", "background-color": "rgb(251, 241, 221)" });
  expect.soft(await style(page, ".pt-row .one-btn-ghost", ["height", ...Object.keys(BTN), "background-color", "color"])).toEqual({ height: "41px", ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".pt-row .one-btn-link", ["color", "background-color", "border-top-color", "height", ...Object.keys(BTN)])).toEqual({ color: BLUE, "background-color": "rgba(0, 0, 0, 0)", "border-top-color": "rgba(0, 0, 0, 0)", height: "41px", ...BTN });

  expect.soft(await style(page, ".pt-detail", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow", "background-color"])).toEqual({ "padding-top": "24px", "padding-left": "24px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px", "background-color": WHITE });
  expect.soft(await style(page, ".pt-detail-title", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "600" });
  await expect(page.locator(".pt-detail-title")).toHaveText("Pitch A: details");
  expect.soft(await style(page, ".pt-grid", ["display", "column-gap", "row-gap", "margin-top", "font-size"])).toEqual({ display: "grid", "column-gap": "12px", "row-gap": "12px", "margin-top": "12px", "font-size": "13px" });
  await expect(page.locator(".pt-grid .pt-label")).toHaveText(["Full name", "Email", "Mobile number", "Role", "Company / organisation", "Role and company (original submission)", "LinkedIn / submitted profile", "Domain", "Best time to call (IST)", "Preferred Fridays", "Received", "Last updated"]);
  await expect(page.locator(".pt-grid .pt-val")).toHaveText(["Pitch A", "a@co.example.test", "+919000000011", "Engineer", "Co A", "Engineer, Co A", "https://linkedin.example.test/in/a", "Open Source", "5 PM–8 PM", "12 Dec, 19 Dec", "28 Nov", "29 Nov"]);
  expect.soft(await style(page, ".pt-label", ["font-size", "color"])).toEqual({ "font-size": "11px", color: MUTED });
  await expect(page.locator(".pt-abs .pt-label")).toHaveText("What participants will walk away with");
  expect.soft(await style(page, ".pt-abs", ["margin-top"])).toEqual({ "margin-top": "12px" });
  expect.soft(await style(page, ".pt-actions", ["margin-top", "column-gap"])).toEqual({ "margin-top": "14px", "column-gap": "10px" });
  await expect(page.locator(".pt-actions .one-btn")).toHaveText(["Speaker thank-you email", "Refresh email status", "Move to trash"]);
  await page.screenshot({ path: "docs/shots/30-built.png", fullPage: true });

  // ---- board 30b: the thank-you confirmation ----
  await page.getByRole("button", { name: "Speaker thank-you email" }).click();
  const dlg = page.getByRole("dialog");
  await expect(dlg.getByText("Send the speaker thank-you email?")).toBeVisible();
  await expect(dlg.getByText("Please confirm you would like to send the branded acknowledgement to a@co.example.test. The email status can be refreshed afterwards.")).toBeVisible();
  expect.soft(await style(page, ".pt-dlg", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "22px", "padding-left": "22px", "border-radius": "18px" });
  expect.soft(await style(page, ".pt-dlg .dc-title", ["font-size", "font-weight"])).toEqual({ "font-size": "16px", "font-weight": "600" });
  expect.soft(await style(page, ".pt-dlg .dc-sub", ["font-size", "color", "margin-top", "margin-bottom"])).toEqual({ "font-size": "13px", color: MUTED, "margin-top": "6px", "margin-bottom": "12px" });
  await expect(dlg.getByRole("button")).toHaveText(["Send email", "Cancel"]);
  expect.soft(await style(page, ".pt-dlg-btns", ["column-gap"])).toEqual({ "column-gap": "10px" });
  await dlg.getByRole("button", { name: "Cancel" }).click();
  await expect(dlg).toBeHidden();
});

// DSC-22: the Enquiry trash and its two confirmation cards (board 30b) at 1280px.
test("DSC-22 Enquiry trash matches board 30b at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/pitches/trash");
  await expect(page.getByRole("heading", { level: 1, name: "Enquiry trash" })).toBeVisible();
  await expect(page.locator(".ops-pagehead .one-sub")).toHaveText("Trashed enquiries stay here until restored or deleted permanently.");
  await expect(page.locator(".ops-pagehead .one-btn")).toHaveText(["Refresh", "Empty trash"]);
  expect.soft(await style(page, ".pt-tabs", ["column-gap", "margin-bottom", "border-bottom-color"])).toEqual({ "column-gap": "22px", "margin-bottom": "16px", "border-bottom-color": BORDER });
  expect.soft(await style(page, ".pt-tabs a", ["padding-top", "padding-left", "font-size", "font-weight", "color", "border-bottom-width", "margin-bottom"])).toEqual({ "padding-top": "10px", "padding-left": "2px", "font-size": "13.5px", "font-weight": "500", color: MUTED, "border-bottom-width": "2px", "margin-bottom": "-1px" });
  expect.soft(await style(page, ".pt-tab-on", ["font-weight", "color", "border-bottom-color"])).toEqual({ "font-weight": "600", color: "rgb(47, 138, 54)", "border-bottom-color": "rgb(47, 138, 54)" });
  await expect(page.locator(".pt-tabs > *")).toHaveText(["Enquiries", "Trash"]);
  await expect(page.locator(".pt-th > div")).toHaveText(["Full name", "Role and company", "Moved to trash", ""]);
  expect(await widths(page, ".pt-th")).toEqual([246, 211, 176, 281]);
  await expect(page.locator(".pt-row").first().locator("> div")).toHaveText(["Pitch C", "Engineer, Co C", "28 Nov", "RestoreDelete permanently"]);
  expect.soft(await style(page, ".pt-row .one-btn-ghost", ["height", ...Object.keys(BTN), "background-color", "color"])).toEqual({ height: "41px", ...BTN, "background-color": WHITE, color: INK });
  expect.soft(await style(page, ".pt-row .one-btn-link", ["color", "height", ...Object.keys(BTN)])).toEqual({ color: BLUE, height: "41px", ...BTN });
  await page.screenshot({ path: "docs/shots/30b-built.png", fullPage: true });

  await page.getByRole("button", { name: "Delete permanently" }).click();
  const dlg = page.getByRole("dialog");
  await expect(dlg.getByText("Delete permanently?")).toBeVisible();
  await expect(dlg.getByText("Type DELETE PERMANENTLY to confirm. This cannot be undone.")).toBeVisible();
  expect.soft(await style(page, ".pt-dlg", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "22px", "padding-left": "22px", "border-radius": "18px" });
  expect.soft(await style(page, ".pt-dlg .pt-confirm label", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px" });
  expect.soft(await style(page, ".pt-dlg .one-input", ["border-radius", "padding-top", "padding-left", "font-size", "border-top-color"])).toEqual({ "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px", "border-top-color": BORDER });
  await expect(dlg.getByPlaceholder("DELETE PERMANENTLY")).toBeVisible();
  expect.soft(await style(page, ".pt-dlg-btns", ["margin-top", "column-gap"])).toEqual({ "margin-top": "12px", "column-gap": "10px" });
  await expect(dlg.getByRole("button")).toHaveText(["Delete permanently", "Cancel"]);
  await dlg.getByRole("button", { name: "Cancel" }).click();
  await expect(dlg).toBeHidden();
});
