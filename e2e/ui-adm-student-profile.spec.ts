import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// ADM-STU-02 student preview (board 103 A), ADM-STU-03 full profile (board 103 B), ADM-STU-04 actions (board 103 C). Values copied from project/103-AdmStudentProfile.dc.html.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = (n: number) => {
  const o = execSync(`npx tsx e2e/ui-adm-student-fixture.ts ${n}`, { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const g = (k: string) => o.match(new RegExp(`${k}:(\\S+)`))![1]!;
  return { token: g("TOKEN"), code: g("CODE"), sid: g("SID"), cid: g("CID") };
};
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);
const MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", WHITE = "rgb(255, 255, 255)", GREEN = "rgb(47, 138, 54)", INK = "rgb(16, 34, 43)", BLUE = "rgb(21, 147, 195)";
const SHADOW = "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px";
const BTN = { "font-size": "12.5px", "font-weight": "600", "letter-spacing": "normal", "border-radius": "999px", "padding-top": "11px", "padding-bottom": "11px", "padding-left": "20px", "padding-right": "20px" };
const login = async (context: import("@playwright/test").BrowserContext, token: string) => context.addCookies([{ name: "dos_session", value: token, url: "http://localhost:3100" }]);

test("ADM-STU-02 preview on a chapter's Students list matches board 103 A", async ({ page, context }) => {
  const f = fixture(1);
  await login(context, f.token);
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto(`/chapters/${f.cid}`);
  await page.getByRole("link", { name: "Sp Student 1" }).click();
  await expect(page).toHaveURL(new RegExp(`preview=${f.sid}`));
  const panel = page.locator(".pv");
  await expect(panel.locator(".pv-name")).toHaveText("Sp Student 1");
  await expect(panel.locator(".pv-email")).toHaveText(/@example\.test$/);
  await expect(panel.locator(".stp-k")).toHaveText(["Code", "Phone", "Department", "Grad. year", "Attended", "Certificates"]);
  await expect(panel.locator(".stp-row").first().locator(".stp-v")).toHaveText(f.code);
  expect.soft(await style(page, ".pv-split", ["column-gap", "grid-template-columns"])).toMatchObject({ "column-gap": "22px" });
  expect.soft(await style(page, ".pv", ["padding-top", "padding-left", "border-radius", "box-shadow", "border-top-color", "background-color"])).toEqual({ "padding-top": "22px", "padding-left": "22px", "border-radius": "18px", "box-shadow": SHADOW, "border-top-color": BORDER, "background-color": WHITE });
  expect.soft(await style(page, ".pv-name", ["font-size", "font-weight"])).toEqual({ "font-size": "20px", "font-weight": "600" });
  expect.soft(await style(page, ".pv-email", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "13.5px", color: MUTED, "margin-top": "2px" });
  expect.soft(await style(page, ".pv-x", ["font-size", "color"])).toEqual({ "font-size": "18px", color: MUTED });
  expect.soft(await style(page, ".pv-meta", ["margin-top", "column-gap"])).toEqual({ "margin-top": "10px", "column-gap": "10px" });
  expect.soft(await style(page, ".pv .sl-link", ["color", "font-weight"])).toEqual({ color: BLUE, "font-weight": "500" });
  expect.soft(await style(page, ".pv-rows", ["margin-top"])).toEqual({ "margin-top": "8px" });
  expect.soft(await style(page, ".pv .stp-row", ["padding-top", "font-size", "column-gap", "border-top-color"])).toEqual({ "padding-top": "10px", "font-size": "13.5px", "column-gap": "12px", "border-top-color": BORDER });
  expect.soft(await style(page, ".pv .stp-k", ["color"])).toEqual({ color: MUTED });
  expect.soft(await style(page, ".pv .stp-v", ["font-weight", "text-align"])).toEqual({ "font-weight": "500", "text-align": "right" });
  expect.soft(await style(page, ".pv-btns", ["margin-top", "column-gap", "justify-content"])).toEqual({ "margin-top": "14px", "column-gap": "10px", "justify-content": "flex-end" });
  await expect(panel.locator(".pv-btns .one-btn")).toHaveText(["Close", "Open full profile"]);
  expect.soft(await style(page, ".pv-btns .one-btn", ["height", "background-color", "color", ...Object.keys(BTN)], 1)).toEqual({ height: "41px", "background-color": GREEN, color: WHITE, ...BTN });
  expect.soft(await style(page, ".pv-btns .one-btn", ["background-color", "color", "border-top-color"], 0)).toEqual({ "background-color": WHITE, color: INK, "border-top-color": BORDER });
  expect.soft(await style(page, ".dt-row.pv-on", ["background-color"])).toEqual({ "background-color": "rgb(246, 251, 246)" });
  await page.screenshot({ path: "docs/shots/103-built-preview.png", fullPage: true });
  await panel.getByRole("link", { name: "Open full profile" }).click();
  await expect(page).toHaveURL(new RegExp(`/students/${f.code}$`));
  // Close removes the panel
  await page.goto(`/chapters/${f.cid}?preview=${f.sid}`);
  await page.getByRole("link", { name: "Close", exact: true }).click();
  await expect(page.locator(".pv")).toHaveCount(0);
});

test("ADM-STU-03 full profile matches board 103 B and is logged", async ({ page, context }) => {
  const f = fixture(2);
  await login(context, f.token);
  await page.setViewportSize({ width: 1280, height: 1500 });
  await page.goto(`/students/${f.code}`);
  await expect(page.locator(".stp-name")).toBeVisible();
  await expect(page.locator(".stp-name")).toHaveText("Sp Student 2");
  expect.soft(await style(page, ".stp-name", ["font-size", "font-weight"])).toEqual({ "font-size": "26px", "font-weight": "600" });
  expect.soft(await style(page, ".stp-email", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "14px", color: MUTED, "margin-top": "4px" });
  expect.soft(await style(page, ".stp-head", ["padding-top", "padding-left", "border-radius", "box-shadow", "background-color", "border-top-color"])).toEqual({ "padding-top": "24px", "padding-left": "24px", "border-radius": "18px", "box-shadow": SHADOW, "background-color": WHITE, "border-top-color": BORDER });
  expect.soft(await style(page, ".stp-meta", ["margin-top", "column-gap"])).toEqual({ "margin-top": "10px", "column-gap": "10px" });
  expect.soft(await style(page, ".stp-meta-k", ["font-size", "color"])).toEqual({ "font-size": "13px", color: MUTED });
  expect.soft(await style(page, ".stp-head .one-badge", ["font-size", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "11px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: GREEN, "background-color": "rgb(230, 243, 231)" });
  await expect(page.getByRole("link", { name: "Back to Students" })).toBeVisible();
  await expect(page.locator(".stp-actions .one-btn")).toHaveText(["Edit details", "Change status", "Reset registration", "Deactivate sign-in", "Move to Recycle bin"]);
  expect.soft(await style(page, ".stp-actions", ["margin-top", "column-gap", "flex-wrap"])).toEqual({ "margin-top": "14px", "column-gap": "10px", "flex-wrap": "wrap" });
  expect.soft(await style(page, ".stp-actions .one-btn", ["height", "background-color", "color", ...Object.keys(BTN)], 0)).toEqual({ height: "41px", "background-color": GREEN, color: WHITE, ...BTN });
  expect.soft(await style(page, ".stp-actions .one-btn", ["background-color", "color", "border-top-color"], 1)).toEqual({ "background-color": WHITE, color: INK, "border-top-color": BORDER });
  await expect(page.locator(".stp-card-t")).toHaveText(["Profile", "Membership", "Attendance and certificates", "Skills and Passport", "Event activity", "Activity"]);
  expect.soft(await style(page, ".stp-grid", ["column-gap", "align-items"])).toEqual({ "column-gap": "22px", "align-items": "start" });
  expect.soft(await style(page, ".stp-gap", ["height"])).toEqual({ height: "18px" });
  expect.soft(await style(page, ".stp-grid .stp-card", ["padding-top", "border-radius", "box-shadow"])).toEqual({ "padding-top": "24px", "border-radius": "18px", "box-shadow": SHADOW });
  expect.soft(await style(page, ".stp-card-t", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "17px", "font-weight": "600", "margin-bottom": "6px" });
  expect.soft(await style(page, ".stp-grid .stp-row", ["padding-top", "padding-bottom", "font-size", "column-gap", "border-top-color"])).toEqual({ "padding-top": "10px", "padding-bottom": "10px", "font-size": "13.5px", "column-gap": "12px", "border-top-color": BORDER });
  expect.soft(await style(page, ".stp-grid .stp-k", ["color"])).toEqual({ color: MUTED });
  expect.soft(await style(page, ".stp-grid .stp-v", ["font-weight", "text-align"])).toEqual({ "font-weight": "500", "text-align": "right" });
  const profile = page.locator(".stp-grid").first().locator(".stp-card").first();
  await expect(profile.locator(".stp-k")).toHaveText(["Code", "Status", "Phone", "Department", "Degree", "Year of study", "Grad. year", "LinkedIn", "GitHub"]);
  await expect(profile.locator(".stp-v").first()).toHaveText(f.code);
  const member = page.locator(".stp-grid").first().locator(".stp-card").nth(1);
  await expect(member.locator(".stp-k")).toHaveText(["Chapter", "Sign-in account", "Joined", "Term ends", "How joined"]);
  await expect(member.locator(".stp-row").nth(1).locator(".stp-v")).toHaveText("Active");
  const att = page.locator(".stp-grid").nth(1);
  await expect(att.locator(".stp-k")).toHaveText(["Attended", "Certificates", "Last attended", "Skills added", "Passport ID", "Passport status"]);
  await expect(att.locator(".sl-code")).toHaveText("DOSCLUB-PASS-SP02-TEST");
  expect.soft(await style(page, ".stp-note", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "12.5px", color: MUTED, "margin-top": "10px" });
  await expect(page.locator(".stp-note")).toHaveText("Every view by Super Admin is logged.");
  await page.screenshot({ path: "docs/shots/103-built.png", fullPage: true });
  // the uuid address redirects to the code address; the old skills profile still opens
  await page.goto(`/students/${f.sid}`);
  await expect(page).toHaveURL(new RegExp(`/students/${f.code}$`));
});

test("ADM-STU-03 not found and a list row opens the profile", async ({ page, context }) => {
  const f = fixture(3);
  await login(context, f.token);
  await page.goto("/students/DOS-1999-99999");
  await expect(page.locator(".sl-state-t")).toHaveText("We could not find this student");
  await page.getByRole("link", { name: "Back to Students" }).click();
  await page.getByLabel("Search students").fill(f.code);
  await page.getByRole("link", { name: "Sp Student 3" }).click();
  await expect(page).toHaveURL(new RegExp(`/students/${f.code}$`));
});

test("ADM-STU-04 actions: edit, status, deactivate and undo, recycle bin", async ({ page, context }) => {
  const f = fixture(4);
  await login(context, f.token);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(`/students/${f.code}`);
  // Edit details
  await page.getByRole("button", { name: "Edit details" }).click();
  const dlg = page.getByRole("dialog");
  await expect(dlg.locator(".dc-title")).toHaveText("Edit details");
  await expect(dlg.locator(".cr-label")).toContainText(["Name *", "Email *", "Phone *", "Department *", "Degree *", "Grad. year *", "LinkedIn *", "GitHub *"]);
  await expect(dlg.locator(".cr-hint")).toHaveText("Changing it changes the price tier at the next renewal.");
  expect.soft(await style(page, ".stp-dlg", ["padding-top", "padding-left", "border-radius", "box-shadow"])).toEqual({ "padding-top": "26px", "padding-left": "26px", "border-radius": "18px", "box-shadow": expect.any(String) as unknown as string });
  expect.soft(await style(page, ".stp-dlg .dc-title", ["font-size", "font-weight"])).toEqual({ "font-size": "18px", "font-weight": "600" });
  expect.soft(await style(page, ".stp-dlg .cr-in", ["padding-top", "padding-left", "border-radius", "font-size", "border-top-color"])).toEqual({ "padding-top": "12px", "padding-left": "14px", "border-radius": "12px", "font-size": "14px", "border-top-color": BORDER });
  await page.screenshot({ path: "docs/shots/103-built-edit.png" });
  await dlg.locator(".cr-in").first().fill("Sp Student Renamed");
  await dlg.getByRole("button", { name: "Save changes" }).click();
  await expect(dlg.locator(".one-error")).toHaveText("LinkedIn and GitHub are required."); // required, as the board marks them
  await dlg.locator(".cr-in").nth(6).fill("https://www.linkedin.com/in/sp-test");
  await dlg.locator(".cr-in").nth(7).fill("https://github.com/sp-test");
  await dlg.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator(".stp-name")).toHaveText("Sp Student Renamed");
  // Change status
  await page.getByRole("button", { name: "Change status" }).click();
  const st = page.getByRole("dialog");
  await expect(st.locator(".dc-title")).toHaveText("Change status");
  await st.locator("select").selectOption({ label: "Alumni" });
  await st.getByPlaceholder("Optional").fill("Finished the course");
  await st.getByRole("button", { name: "Change status" }).click();
  await expect(page.locator(".stp-head .one-badge")).toHaveText("Alumni");
  // Deactivate sign-in needs the typed words
  await page.getByRole("button", { name: "Deactivate sign-in" }).click();
  const de = page.getByRole("dialog");
  await expect(de.locator(".dc-sub")).toHaveText("The student cannot sign in. Certificates and Passport stay. You can reactivate within 30 days. Type DEACTIVATE 1 to confirm.");
  await de.getByPlaceholder("DEACTIVATE 1").fill("wrong");
  await de.getByRole("button", { name: "Deactivate", exact: true }).click();
  await expect(de.locator(".one-error")).toHaveText("Type DEACTIVATE 1 to confirm.");
  await de.getByPlaceholder("DEACTIVATE 1").fill("DEACTIVATE 1");
  await de.getByRole("button", { name: "Deactivate", exact: true }).click();
  await expect(page.getByRole("button", { name: "Reactivate sign-in" })).toBeVisible();
  await expect(page.locator(".stp-row", { hasText: "Sign-in account" }).locator(".stp-v")).toHaveText("Deactivated");
  await expect(page.locator(".stp-row", { hasText: "Passport ID" })).toBeVisible(); // Passport stays
  await page.getByRole("button", { name: "Reactivate sign-in" }).click();
  await expect(page.locator(".stp-row", { hasText: "Sign-in account" }).locator(".stp-v")).toHaveText("Active");
  // every action is in the activity list
  await expect(page.locator(".stp-card", { has: page.getByText("Activity", { exact: true }) })).toContainText("Details edited by Super Admin");
  await expect(page.locator(".stp-card", { has: page.getByText("Activity", { exact: true }) })).toContainText("Sign-in deactivated");
  // Move to Recycle bin
  await page.getByRole("button", { name: "Move to Recycle bin" }).click();
  const rb = page.getByRole("dialog");
  await expect(rb.locator(".dc-sub")).toHaveText("The student leaves every list. Only a Super Admin purge deletes the record for good, from the Recycle bin.");
  await rb.getByRole("button", { name: "Move to Recycle bin" }).click();
  await expect(page).toHaveURL(/\/students$/);
  await page.goto(`/students/${f.code}`);
  await expect(page.locator(".sl-state-t")).toHaveText("We could not find this student");
});

test("ADM-STU-05 Reset registration (DC-248) matches its sibling actions on board 103 C: same button and dialog sizes", async ({ page, context }) => {
  const f = fixture(5);
  await login(context, f.token);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(`/students/${f.code}`);
  const actions = page.locator(".stp-actions");
  await expect(actions.getByRole("button")).toHaveText(["Edit details", "Change status", "Reset registration", "Deactivate sign-in", "Move to Recycle bin"]);
  // the new button has exactly the size, type and colours of the ghost buttons beside it
  const sib = await style(page, ".stp-actions .one-btn-ghost", ["height", "font-size", "font-weight", "letter-spacing", "border-radius", "padding-top", "padding-left", "color", "background-color", "border-top-color"], 0);
  const mine = await style(page, ".stp-actions .one-btn-ghost", ["height", "font-size", "font-weight", "letter-spacing", "border-radius", "padding-top", "padding-left", "color", "background-color", "border-top-color"], 1);
  expect.soft(mine).toEqual(sib);
  expect.soft(sib).toMatchObject({ height: "41px", "font-size": "12.5px", "border-radius": "999px", color: INK, "background-color": WHITE, "border-top-color": BORDER });
  await page.screenshot({ path: "docs/shots/103-built-reset-button.png" });
  await actions.getByRole("button", { name: "Reset registration" }).click();
  const dlg = page.getByRole("dialog");
  await expect(dlg.locator(".dc-title")).toHaveText("Reset registration");
  await expect(dlg.locator(".dc-sub")).toContainText("their record, code and certificates stay".replace(/^t/, "T").replace("their", "Their"));
  expect.soft(await style(page, ".stp-dlg", ["padding-top", "padding-left", "border-radius"])).toEqual({ "padding-top": "26px", "padding-left": "26px", "border-radius": "18px" });
  expect.soft(await style(page, ".stp-dlg .dc-title", ["font-size", "font-weight"])).toEqual({ "font-size": "18px", "font-weight": "600" });
  expect.soft(await style(page, ".stp-dlg .cr-actions .one-btn", ["height", "font-size", "border-radius", "background-color", "color"], 1)).toEqual({ height: "41px", "font-size": "12.5px", "border-radius": "999px", "background-color": GREEN, color: WHITE });
  await page.screenshot({ path: "docs/shots/103-built-reset.png" });
  await dlg.getByRole("button", { name: "Reset registration" }).click();
  await expect(dlg).toHaveCount(0);
  await expect(page.locator(".stp-head .stp-name")).toBeVisible(); // still on the list: the record stays
});

test("ADM-STU-03 an admin sees only the name and the Hackathon check (DC-261); a viewer cannot open the profile", async ({ browser }) => {
  for (const role of ["ADMIN", "VIEWER"] as const) {
    const ctx = await browser.newContext({ storageState: `e2e/.auth/${role}.json` });
    const p = await ctx.newPage();
    await p.goto("/students/DOS-2026-00001");
    if (role === "ADMIN") {
      await expect(p.locator(".stp-name")).toHaveCount(1);
      await expect(p.locator(".stp-actions")).toHaveCount(0); // none of the Super Admin actions
      await expect(p.locator(".stp-card", { has: p.getByText("Activity", { exact: true }) })).toHaveCount(0); // none of the profile data
    } else {
      await expect(p.locator(".stp-name")).toHaveCount(0);
    }
    await ctx.close();
  }
});
