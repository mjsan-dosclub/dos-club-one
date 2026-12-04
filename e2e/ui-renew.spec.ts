import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-30 and DSC-31: the student renewal page (board 94) and the payment return and ended states (board 95) at 1280px.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = (fx: Record<string, string> = {}) => {
  const out = execSync("npx tsx e2e/ui-renew-fixture.ts", { env: { ...process.env, ...fx, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  return { token: out.match(/TOKEN:(\S+)/)![1]!, member: out.match(/MEMBER:(\S+)/)![1]! };
};
const signIn = (context: import("@playwright/test").BrowserContext, token: string) => context.addCookies([{ name: "dos_member_session", value: token, url: "http://localhost:3100" }]);
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", BG = "rgb(244, 247, 249)", WHITE = "rgb(255, 255, 255)", BLUE = "rgb(21, 147, 195)";
const GREEN = "rgb(47, 138, 54)";
const BTN = { "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px" };
const widths = (page: Page, sel: string) => page.evaluate((s) => Array.from(document.querySelector(s)!.children).map((e) => Math.round(e.getBoundingClientRect().width)), sel);

test("DSC-30 Renew your membership matches board 94 at 1280px; the proof gate, the ID card and the review states", async ({ page, context }) => {
  await signIn(context, fixture({ FX_LEFT: "30" }).token);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/renew");
  await expect(page.getByRole("heading", { level: 1, name: "Renew your membership" })).toBeVisible();
  expect.soft(await style(page, "h1", ["font-size", "font-weight", "letter-spacing"])).toEqual({ "font-size": "32px", "font-weight": "600", "letter-spacing": "-0.8px" });
  await expect(page.getByText("Keep your sessions, certificates, Skills and Passport for another 52 weeks.")).toBeVisible();
  expect.soft(await style(page, ".rn-grid", ["display", "column-gap", "margin-top"])).toEqual({ display: "grid", "column-gap": "22px", "margin-top": "20px" });
  const w = await widths(page, ".rn-grid");
  expect(Math.round((w[0]! / w[1]!) * 10) / 10).toBe(1.4);
  expect.soft(await style(page, ".rn-card", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow", "background-color"])).toEqual({ "padding-top": "24px", "padding-left": "24px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px", "background-color": WHITE });
  await expect(page.locator(".rn-title")).toHaveText("Your details for renewal");
  expect.soft(await style(page, ".rn-title", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "600" });
  await expect(page.locator(".rn-label")).toHaveText(["Year of study *", "Passing-out year *"]);
  expect.soft(await style(page, ".rn-label", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px" });
  expect.soft(await style(page, "#rn-year", ["border-top-color", "border-radius", "padding-top", "padding-left", "font-size", "background-color"])).toEqual({ "border-top-color": BORDER, "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px", "background-color": WHITE });
  expect.soft(await style(page, "#rn-pass", ["background-color", "color", "border-radius"])).toEqual({ "background-color": BG, color: MUTED, "border-radius": "12px" });
  await expect(page.locator("#rn-year option")).toHaveText(["2nd year", "3rd year", "4th year", "Passed out"]);
  await expect(page.locator("#rn-pass")).toHaveValue("2030");
  await expect(page.locator(".rn-help").first()).toHaveText("You can pick 2nd year, 3rd year, 4th year or Passed out. 1st year is not offered because you joined in " + (await page.locator(".rn-row-v").first().innerText()).slice(-4) + ".");
  expect.soft(await style(page, ".rn-help", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "12px", color: MUTED, "margin-top": "5px" });
  // the summary card
  await expect(page.locator(".rn-card").nth(1).locator(".one-eyebrow")).toHaveText("Membership");
  await expect(page.locator(".rn-plan")).toHaveText("DOS Club individual, 52 weeks");
  await expect(page.locator(".rn-row-k")).toHaveText(["Member since", "Renewal due", "New term", "Membership price, studying", "Payment gateway charge"]);
  await expect(page.locator(".rn-row-v").nth(3)).toHaveText("Rs 1000");
  await expect(page.locator(".rn-row-v").nth(4)).toHaveText("3% of the price, added on the payment page");
  expect.soft(await style(page, ".rn-row", ["padding-top", "border-top-color", "font-size", "column-gap"])).toEqual({ "padding-top": "10px", "border-top-color": BORDER, "font-size": "13.5px", "column-gap": "12px" });
  expect.soft(await style(page, ".rn-row-k", ["color"])).toEqual({ color: MUTED });
  expect.soft(await style(page, ".rn-row-v", ["font-weight", "text-align"])).toEqual({ "font-weight": "500", "text-align": "right" });
  await expect(page.locator(".rn-total")).toHaveText("Price, without GSTRs 1000");
  expect.soft(await style(page, ".rn-total-n", ["font-size", "font-weight"])).toEqual({ "font-size": "28px", "font-weight": "600" });
  expect.soft(await style(page, ".rn-total", ["padding-top", "padding-bottom", "margin-top", "border-top-color"])).toEqual({ "padding-top": "14px", "padding-bottom": "4px", "margin-top": "6px", "border-top-color": BORDER });
  const pay = page.getByRole("button", { name: "Continue to payment" });
  await expect(pay).toBeEnabled();
  expect.soft(await style(page, ".rn-pay .one-btn", ["height", ...Object.keys(BTN), "background-color", "color"])).toEqual({ height: "41px", ...BTN, "background-color": GREEN, color: WHITE });
  await expect(page.locator(".rn-note")).toHaveText("The total with the gateway charge is shown before you pay. You pay on the Open Source Friday website, then come back here.");
  await expect(page.locator(".one-notice b")).toHaveText("Master's students pay Rs 1000 after approval");
  await page.screenshot({ path: "docs/shots/94-built.png", fullPage: true });

  // The master's box: Continue to payment turns off until the ID card is approved.
  await page.getByLabel("I am studying for a master's or another degree").check();
  await expect(page.locator("#rn-level")).toHaveValue("Master's");
  await expect(page.locator(".rn-drop-name")).toHaveText("No file chosen");
  expect.soft(await style(page, ".rn-drop", ["border-top-style", "border-top-color", "background-color", "border-radius", "padding-top", "padding-left"])).toEqual({ "border-top-style": "dashed", "border-top-color": "rgb(184, 199, 207)", "background-color": "rgb(246, 251, 246)", "border-radius": "12px", "padding-top": "16px", "padding-left": "14px" });
  // a wrong file is refused with the message; a JPG is accepted and goes under review
  await page.locator('input[name="idCard"]').setInputFiles({ name: "card.png", mimeType: "image/png", buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]) });
  await expect(page.locator(".one-error")).toHaveText("The ID card must be a JPG.");
  await page.locator('input[name="idCard"]').setInputFiles({ name: "meena-id-card.jpg", mimeType: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 1]) });
  await expect(page.locator(".rn-review")).toContainText("Under reviewWe are checking your ID card");
  await expect(page.locator(".rn-drop-name")).toHaveText("meena-id-card.jpg");
  await expect(page.getByRole("button", { name: "Replace" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue to payment" })).toBeDisabled();
  expect.soft(await style(page, ".rn-pay .one-btn", ["background-color", "color", "cursor"])).toEqual({ "background-color": "rgb(238, 242, 244)", color: "rgb(107, 123, 132)", cursor: "not-allowed" });
  await expect(page.locator(".rn-note")).toContainText("Available after your ID card is approved.");
  await page.screenshot({ path: "docs/shots/94b-built.png", fullPage: true });
});

test("DSC-30 the ID card review states and the locked prices", async ({ page, context }) => {
  await signIn(context, fixture({ FX_CLAIM: "approved" }).token);
  await page.goto("/renew");
  await expect(page.locator(".rn-review")).toContainText("ApprovedYour ID card is approvedYou can pay Rs 1000 for 52 weeks. The gateway charge is added on the payment page.");
  await expect(page.getByRole("button", { name: "Continue to payment" })).toBeEnabled();
  await context.clearCookies();
  await signIn(context, fixture({ FX_CLAIM: "rejected" }).token);
  await page.goto("/renew");
  await expect(page.locator(".rn-review")).toContainText("Not approvedWe could not approve your ID cardReason: the photo is not readable. Send a clearer one.");
  await expect(page.getByRole("button", { name: "Continue to payment" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Replace" })).toBeVisible();
  // passed out: the price follows the passing year and cannot be edited
  const year = new Date().getFullYear();
  await context.clearCookies();
  await signIn(context, fixture({ FX_PASS: String(year) }).token);
  await page.goto("/renew");
  await expect(page.locator(".rn-row-v").nth(3)).toHaveText("Rs 2500");
  await expect(page.locator(".rn-row-k").nth(3)).toHaveText("Membership price, passed out under 1 year");
  await expect(page.locator("#rn-pass")).toHaveAttribute("readonly", "");
  await context.clearCookies();
  await signIn(context, fixture({ FX_PASS: String(year - 3) }).token);
  await page.goto("/renew");
  await expect(page.locator(".rn-total-n")).toHaveText("Rs 5000");
});

test("DSC-31 Continue opens the payment page in a new tab and the page waits; the confirmation refreshes it by itself", async ({ page, context }) => {
  const { token, member } = fixture({ FX_LEFT: "10" });
  await signIn(context, token);
  await context.route("https://osf.example.test/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "OSF pay (test)" }));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/renew");
  const [tab] = await Promise.all([context.waitForEvent("page"), page.getByRole("button", { name: "Continue to payment" }).click()]);
  await expect.poll(() => tab.url()).toMatch(/ref=/);
  expect(tab.url()).toMatch(/^https:\/\/osf\.example\.test\/pay\?ref=[0-9a-f-]{36}$/);
  await expect(page.locator(".rn-state")).toContainText("ConfirmingWe are confirming your payment");
  expect.soft(await style(page, ".rn-state", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow", "background-color"])).toEqual({ "padding-top": "26px", "padding-left": "26px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px", "background-color": WHITE });
  expect.soft(await style(page, ".rn-state-title", ["font-size", "font-weight", "margin-top", "color"])).toEqual({ "font-size": "20px", "font-weight": "600", "margin-top": "10px", color: INK });
  expect.soft(await style(page, ".rn-state-text", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13.5px", "line-height": "20.25px", color: MUTED, "margin-top": "6px" });
  expect.soft(await style(page, ".rn-state-btns", ["margin-top", "column-gap"])).toEqual({ "margin-top": "16px", "column-gap": "10px" });
  await page.screenshot({ path: "docs/shots/95-built.png", fullPage: true });
  // the payment site reports: the waiting page turns into Renewed by itself (no click)
  const ref = new URL(tab.url()).searchParams.get("ref")!;
  execSync(`npx tsx -e "import('./prisma/client-for-scripts').then(async ({ scriptClient }) => { const db = scriptClient('${TEST_DB}'); await db.membershipRenewal.update({ where: { id: '${ref}' }, data: { status: 'PAID', paidAt: new Date() } }); await db.\\$disconnect(); })"`, { env: { ...process.env, DATABASE_URL: TEST_DB } });
  await expect(page.locator(".rn-state")).toContainText("RenewedYou are renewed until", { timeout: 15000 });
  await expect(page.locator(".rn-state-title")).toHaveCSS("color", GREEN);
  expect(member).toBeTruthy();
  await page.reload();
  await expect(page.locator(".rn-state")).toContainText("Nothing to pay now.");
});

test("DSC-31 not paid and cancelled; the ended states replace the Chapter ended screens", async ({ page, context }) => {
  const { token } = fixture({ FX_LEFT: "10" });
  await signIn(context, token);
  await context.route("https://osf.example.test/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "OSF pay (test)" }));
  await page.goto("/renew");
  const [tab] = await Promise.all([context.waitForEvent("page"), page.getByRole("button", { name: "Continue to payment" }).click()]);
  const ref = await expect.poll(() => tab.url()).toMatch(/ref=/).then(() => new URL(tab.url()).searchParams.get("ref")!);
  const set = (s: string) => execSync(`npx tsx -e "import('./prisma/client-for-scripts').then(async ({ scriptClient }) => { const db = scriptClient('${TEST_DB}'); await db.membershipRenewal.update({ where: { id: '${ref}' }, data: { status: '${s}' } }); await db.\\$disconnect(); })"`, { env: { ...process.env, DATABASE_URL: TEST_DB } });
  set("NOT_PAID");
  await expect(page.locator(".rn-state")).toContainText("Not paidYour payment did not go through", { timeout: 15000 });
  await expect(page.locator(".rn-state-title")).toHaveCSS("color", "rgb(192, 57, 43)");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Renew your membership" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue to payment" })).toBeVisible();
  // grace (2 days past the last day), then ended
  await context.clearCookies();
  await signIn(context, fixture({ FX_LEFT: "-2" }).token);
  await page.goto("/renew");
  await expect(page.locator(".rn-state").first()).toContainText(/Grace periodYour membership ended on \d{1,2} \w{3}\. 5 days of access left/);
  await expect(page.locator(".rn-state").first().locator(".one-btn")).toHaveText(["Renew now", "View my passport"]);
  await page.screenshot({ path: "docs/shots/95b-built.png", fullPage: true });
  await context.clearCookies();
  await signIn(context, fixture({ FX_LEFT: "-20" }).token);
  await page.goto("/renew");
  await expect(page.locator(".rn-state").first()).toContainText("Membership endedYour membership has endedYour passport and certificates are safe and downloadable. New sessions need a renewal.");
});

test("DSC-30 Home shows the reminder from 30 days before, with Renew now", async ({ page, context }) => {
  await signIn(context, fixture({ FX_LEFT: "30" }).token);
  await page.goto("/home");
  await expect(page.locator(".rn-banner b")).toContainText("Your membership renews on");
  await expect(page.locator(".rn-banner span")).toContainText("30 days left. Renew any time before then.");
  await expect(page.getByRole("link", { name: "Renew now" })).toHaveAttribute("href", "/renew");
  await context.clearCookies();
  await signIn(context, fixture({ FX_LEFT: "1" }).token);
  await page.goto("/home");
  await expect(page.locator(".rn-banner b")).toHaveText("Your membership ends tomorrow");
  await context.clearCookies();
  await signIn(context, fixture({ FX_LEFT: "31" }).token);
  await page.goto("/home");
  await expect(page.locator(".rn-banner")).toHaveCount(0);
});
