import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
// One key for the run: the web server and the specs (which seal the one-shot note cookie) share it.
const ENCRYPTION_KEY = process.env.E2E_ENCRYPTION_KEY ?? randomBytes(32).toString("base64"); // workers load this file again: the first load exports it so they get the same key
process.env.E2E_ENCRYPTION_KEY = ENCRYPTION_KEY;

// E2E runs a production build against the disposable dos_test database.
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", viewport: { width: 1280, height: 800 } },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } }, dependencies: ["setup"], testIgnore: /auth\.setup\.ts/ },
    // UX-01: Safari's engine. Only the cross-browser layout spec runs here.
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1280, height: 800 } }, dependencies: ["setup"], testMatch: /ux\.spec\.ts/ },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL: TEST_DB,
      APP_ORIGIN: `http://localhost:${PORT}`,
      APP_ENCRYPTION_KEY: ENCRYPTION_KEY,
      RECOVERY_PEPPER: randomBytes(32).toString("base64"),
      NODE_ENV: "production",
      ONE_FF_FRIDAYS: "on", // the My progress page is off in production until the owner switches it on (DC-254)
      RENEWAL_PAY_URL: "https://osf.example.test/pay", // test value for the renewal specs (DC-194)
    },
  },
});
