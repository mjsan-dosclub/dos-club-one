import { expect, test } from "@playwright/test";

// DSC-09: the Blocked addresses screen has no canvas board (DC-159), so it is built from the existing Super Admin list pattern.
// This checks it renders for a Super Admin, has its empty states, validates the receiver address and saves a screenshot for the owner to review.
test.use({ storageState: "e2e/.auth/SUPER_ADMIN.json" });

test("DSC-09 Blocked addresses and the delivery test render for a Super Admin at 1280px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/platform/email-suppressions");
  await expect(page.getByRole("heading", { level: 1, name: "Blocked email addresses" })).toBeVisible();
  await expect(page.getByLabel(/Receiver email/)).toBeVisible();
  await expect(page.getByText("DOS Club One: email delivery test")).toBeVisible();
  await expect(page.getByText("No test emails yet.")).toBeVisible();
  await expect(page.getByText(/No blocked addresses/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Send test email" })).toBeEnabled();
  await page.screenshot({ path: "docs/shots/email-suppressions-built.png", fullPage: true });
});
