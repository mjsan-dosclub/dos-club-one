import { expect, test } from "@playwright/test";

// DSC-30: the Email templates page (DC-234, no canvas board) lists every template with a Preview link, and a preview shows the email with sample data.
test.describe("Super Admin", () => {
  test.use({ storageState: "e2e/.auth/SUPER_ADMIN.json" });

  test("DSC-30 the list shows every template and a preview opens the email in a frame", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/platform/email-templates");
    await expect(page.getByRole("heading", { level: 1, name: "Email templates" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Email templates" })).toBeVisible(); // the menu entry
    await expect(page.getByText("Seat invite", { exact: true })).toBeVisible();
    await expect(page.getByText("Corporate payment confirmation", { exact: true })).toBeVisible();
    expect(await page.getByRole("link", { name: /^Preview / }).count()).toBeGreaterThan(15);
    await page.screenshot({ path: "docs/shots/email-templates-built.png", fullPage: true });
    await page.getByRole("link", { name: "Preview Seat invite: Sample" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Seat invite" })).toBeVisible();
    await expect(page.getByText("your seat at DOS Club ONE is ready")).toBeVisible();
    const frame = page.frameLocator("iframe");
    await expect(frame.getByRole("link", { name: "Claim your seat" }).first()).toBeVisible();
    await expect(page.locator("iframe")).toHaveAttribute("sandbox", "");
    await page.getByText("Plain-text version").click();
    await expect(page.locator(".em-text pre")).toContainText("Meena");
    await page.screenshot({ path: "docs/shots/email-preview-built.png", fullPage: true });
  });

  test("DSC-30 a template with versions shows a chip for each, and an unknown template is not found", async ({ page }) => {
    await page.goto("/platform/email-templates/claimDecision?v=1");
    await expect(page.getByRole("link", { name: "Rejected, with a reason" })).toHaveAttribute("aria-current", "true");
    await expect(page.frameLocator("iframe").getByText("We could not match your name").last()).toBeVisible();
    await page.goto("/platform/email-templates/nope");
    await expect(page.getByText(/could not be found|404/i).first()).toBeVisible();
  });
});

test.describe("College admin", () => {
  test.use({ storageState: "e2e/.auth/ADMIN.json" });
  test("DSC-30 only a Super Admin can open the page", async ({ page }) => {
    const res = await page.goto("/platform/email-templates");
    expect(res?.status() === 403 || res?.status() === 404 || !/Email templates/.test((await page.locator("h1").allTextContents()).join())).toBe(true);
  });
});
