import { describe, it, expect } from "vitest";
import { runtimeFlags, zoomMayRegister } from "../../src/server/runtime-flags";

describe("environment guard (OSF runtime-flags.js, DC-051)", () => {
  it("RT01 only the production site counts as production; anything unknown is treated as not production", () => {
    expect(runtimeFlags({ VERCEL_ENV: "production" }).production).toBe(true);
    expect(runtimeFlags({ VERCEL_ENV: "preview" }).production).toBe(false);
    expect(runtimeFlags({}).production).toBe(false);
    expect(runtimeFlags({ VERCEL_ENV: "production", ONE_ENV: "preview" }).environment).toBe("preview"); // ONE_ENV wins
    expect(runtimeFlags({ ONE_ENV: "nonsense" }).environment).toBe("development");
  });
  it("RT02 the Zoom test list is read as lower-case emails without spaces or blanks", () => {
    expect(runtimeFlags({ ZOOM_TEST_ALLOWLIST: " A@Example.test, ,b@example.test " }).zoomTestAllowlist).toEqual(["a@example.test", "b@example.test"]);
    expect(runtimeFlags({}).zoomTestAllowlist).toEqual([]);
  });
  it("RT03 Zoom may register an email only when the site is live and the event is real, or the email is on the test list", () => {
    const live = runtimeFlags({ ONE_ENV: "production", ZOOM_TEST_ALLOWLIST: "tester@example.test" });
    expect(zoomMayRegister(live, { email: "student@example.test", isTest: false })).toBe(true);
    expect(zoomMayRegister(live, { email: "student@example.test", isTest: true })).toBe(false); // a test event never reaches real students
    expect(zoomMayRegister(live, { email: "TESTER@example.test ", isTest: true })).toBe(true);
    const dev = runtimeFlags({ ONE_ENV: "preview", ZOOM_TEST_ALLOWLIST: "tester@example.test" });
    expect(zoomMayRegister(dev, { email: "student@example.test", isTest: false })).toBe(false); // outside production only the test list
    expect(zoomMayRegister(dev, { email: "tester@example.test", isTest: false })).toBe(true);
    expect(zoomMayRegister(runtimeFlags({ ONE_ENV: "production" }), { email: "tester@example.test", isTest: true })).toBe(false); // empty list: nobody
  });
});
