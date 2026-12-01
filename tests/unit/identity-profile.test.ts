import { describe, it, expect } from "vitest";
import { fromGithub, fromGoogle, fromMicrosoft } from "../../src/server/identity/profile";

describe("provider profile mapping", () => {
  it("I03 Google email counts only when email_verified is true", () => {
    expect(fromGoogle({ sub: "1", email: "a@x.test", email_verified: true }).emailVerified).toBe(true);
    expect(fromGoogle({ sub: "1", email: "a@x.test", email_verified: false }).emailVerified).toBe(false);
    expect(fromGoogle({ sub: "1", email: "a@x.test" }).emailVerified).toBe(false);
  });
  it("I03 GitHub uses only a primary and verified address, never an unverified primary", () => {
    expect(fromGithub(42, [{ email: "p@x.test", primary: true, verified: false }, { email: "s@x.test", primary: false, verified: true }])).toMatchObject({ providerUserId: "42", email: null, emailVerified: false });
    expect(fromGithub(42, [{ email: "p@x.test", primary: true, verified: true }])).toMatchObject({ email: "p@x.test", emailVerified: true });
  });
  it("I09 GitHub identity is the numeric ID, so a rename changes nothing", () => {
    expect(fromGithub(42, []).providerUserId).toBe(fromGithub("42", []).providerUserId);
  });
  it("I03 Microsoft email is never trusted", () => {
    expect(fromMicrosoft({ sub: "m1", email: "a@college.test" })).toMatchObject({ provider: "microsoft", emailVerified: false });
  });
});
