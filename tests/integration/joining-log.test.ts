import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/webhooks/joining/route";
import { joiningSign } from "@/server/joining-webhook";

// JOIN-11 (DC-357, OQ-354): every report OSF sends leaves one log line with its outcome, so a lost payment confirmation can be traced. No names, emails or phones in it.
const SECRET = "log-test-" + "x".repeat(24);
const call = (body: string, sig: string | null) => POST(new Request("http://localhost/api/webhooks/joining", { method: "POST", body, headers: sig ? { "x-joining-signature": sig } : {} }));
let lines: string[];
beforeEach(() => {
  process.env.JOINING_WEBHOOK_SECRET = SECRET; process.env.LOG_IN_TESTS = "1";
  lines = [];
  vi.spyOn(console, "info").mockImplementation((s: string) => { lines.push(String(s)); });
});
afterEach(() => { vi.restoreAllMocks(); delete process.env.LOG_IN_TESTS; delete process.env.JOINING_WEBHOOK_SECRET; });

describe("joining report log", () => {
  it("JOIN-11 a bad signature and a bad body each log one line with the reason and no personal data", async () => {
    const body = JSON.stringify({ email: "someone@example.test", name: "Some One", mobile: "9000012345" });
    expect((await call(body, "deadbeef")).status).toBe(401);
    expect((await call("not json", joiningSign(SECRET, "not json"))).status).toBe(400);
    expect((await call(JSON.stringify({}), joiningSign(SECRET, "{}"))).status).toBe(400);
    const logged = lines.map((l) => JSON.parse(l)).filter((l) => l.event === "joining_report_rejected");
    expect(logged.map((l) => [l.status, l.reason])).toEqual([[401, "bad_signature"], [400, "bad_request"], [400, "bad_request"]]);
    expect(lines.join("\n")).not.toMatch(/someone@example|Some One|9000012345/);
  });
});
