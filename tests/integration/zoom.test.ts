import { describe, it, expect } from "vitest";
import { createZoomClient, ZoomError } from "@/server/zoom";

// A fake Zoom: only the endpoints we call, answering like the documented API. No network.
type Hit = { method: string; url: string; headers: Headers; body?: string };
function fakeZoom(routes: (hit: Hit) => Response | undefined, hits: Hit[] = []) {
  const fetchImpl = (async (url: string, init: RequestInit = {}) => {
    const hit: Hit = { method: String(init.method ?? "GET"), url, headers: new Headers(init.headers), body: init.body as string | undefined };
    hits.push(hit);
    if (url === "https://zoom.us/oauth/token") return new Response(JSON.stringify({ access_token: "tok-1", token_type: "bearer", expires_in: 3600 }), { status: 200 });
    return routes(hit) ?? new Response("{}", { status: 404 });
  }) as unknown as typeof fetch;
  return { fetchImpl, hits };
}
const ENV = { ZOOM_ACCOUNT_ID: "acct", ZOOM_CLIENT_ID: "cid", ZOOM_CLIENT_SECRET: "sec" };
const json = (o: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(o), { status, headers });
const meeting = (o: Record<string, unknown> = {}) => ({ id: 12345678901, type: 2, start_time: "2026-12-04T13:30:00Z", duration: 60, settings: { approval_type: 0, registrants_email_notification: true, registrants_confirmation_email: true }, ...o });
const episode = { event_date: "2026-12-04", event_time: "7:00 PM - 8:00 PM" };

describe("Zoom client (server-to-server, documented endpoints)", () => {
  it("ZM01 not configured until all three settings exist; no call is made without them", async () => {
    const { fetchImpl, hits } = fakeZoom(() => undefined);
    const z = createZoomClient({ env: { ZOOM_ACCOUNT_ID: "a" }, fetchImpl });
    expect(z.configured()).toBe(false);
    await expect(z.validateMeeting("12345678901")).rejects.toMatchObject({ status: 503 });
    expect(hits).toHaveLength(0);
  });
  it("ZM02 the token is asked with the Basic header and account_credentials, then reused", async () => {
    const { fetchImpl, hits } = fakeZoom((h) => (h.url.includes("/meetings/12345678901") ? json(meeting()) : undefined));
    const z = createZoomClient({ env: ENV, fetchImpl });
    await z.validateMeeting("12345678901", episode);
    await z.validateMeeting("12345678901", episode);
    const token = hits.filter((h) => h.url === "https://zoom.us/oauth/token");
    expect(token).toHaveLength(1);
    expect(token[0]!.method).toBe("POST");
    expect(token[0]!.headers.get("authorization")).toBe(`Basic ${Buffer.from("cid:sec").toString("base64")}`);
    expect(String(token[0]!.body)).toContain("grant_type=account_credentials");
    expect(String(token[0]!.body)).toContain("account_id=acct");
    expect(hits.find((h) => h.url.includes("/meetings/"))!.headers.get("authorization")).toBe("Bearer tok-1");
  });
  it("ZM03 a meeting must be scheduled, non-recurring, auto-approve, with Zoom's own emails on, and match the episode's time", async () => {
    const check = (m: unknown, ep = episode) => createZoomClient({ env: ENV, fetchImpl: fakeZoom(() => json(m)).fetchImpl }).validateMeeting("12345678901", ep);
    await expect(check(meeting())).resolves.toBeUndefined();
    await expect(check(meeting({ type: 8 }))).rejects.toThrow(/scheduled, non-recurring/);
    await expect(check(meeting({ settings: { approval_type: 1, registrants_email_notification: true, registrants_confirmation_email: true } }))).rejects.toThrow(/automatic approval/);
    await expect(check(meeting({ settings: { approval_type: 0, registrants_email_notification: false, registrants_confirmation_email: true } }))).rejects.toThrow(/confirmation emails/);
    await expect(check(meeting({ start_time: "2026-12-04T14:00:00Z" }))).rejects.toThrow(/does not match/);
    await expect(check(meeting({ duration: 90 }))).rejects.toThrow(/does not match/);
  });
  it("ZM04 a Meeting ID is 9 to 11 digits", async () => {
    const z = createZoomClient({ env: ENV, fetchImpl: fakeZoom(() => undefined).fetchImpl });
    await expect(z.validateMeeting("123")).rejects.toMatchObject({ status: 400 });
  });
  it("ZM05 attendance reads the meeting report and every page of participants, asking for the registrant id", async () => {
    const { fetchImpl, hits } = fakeZoom((h) => {
      if (h.url.endsWith("/report/meetings/12345678901")) return json({ id: 12345678901, uuid: "abc==", start_time: "2026-12-04T13:30:00Z" });
      if (h.url.includes("/participants")) {
        const u = new URL(h.url);
        return u.searchParams.get("next_page_token") ? json({ participants: [{ name: "B", duration: 2400 }], next_page_token: "" }) : json({ participants: [{ name: "A", user_email: "a@example.test", duration: 3000, registrant_id: "R1" }], next_page_token: "p2" });
      }
      return undefined;
    });
    const r = await createZoomClient({ env: ENV, fetchImpl }).attendance("12345678901");
    expect(r.meetingUuid).toBe("abc==");
    expect(r.participants.map((p) => p.name)).toEqual(["A", "B"]);
    expect(hits.filter((h) => h.url.includes("/participants"))).toHaveLength(2);
    expect(hits.find((h) => h.url.includes("/participants"))!.url).toContain("include_fields=registrant_id");
  });
  it("ZM06 attendance that is empty or still processing is not treated as 'everyone absent'", async () => {
    const { fetchImpl } = fakeZoom((h) => (h.url.includes("/participants") ? json({ participants: [{ name: "A", duration: 0 }] }) : json({ id: 12345678901, uuid: "u", start_time: "2026-12-04T13:30:00Z" })));
    await expect(createZoomClient({ env: ENV, fetchImpl }).attendance("12345678901")).rejects.toMatchObject({ status: 202 });
  });
  it("ZM07 adding a registrant reuses an existing one for the same email; otherwise it creates one and returns the personal join link", async () => {
    const posted: string[] = [];
    const base = (existing: unknown[]) => fakeZoom((h) => {
      if (h.method === "GET" && h.url.includes("/registrants")) return json({ registrants: existing, next_page_token: "" });
      if (h.method === "POST" && h.url.endsWith("/registrants")) { posted.push(String(h.body)); return json({ registrant_id: "R9", join_url: "https://zoom.example.test/j/1?tk=abc" }, 201); }
      return undefined;
    }).fetchImpl;
    const had = await createZoomClient({ env: ENV, fetchImpl: base([{ id: "R5", email: "A@Example.test", join_url: "https://zoom.example.test/j/1?tk=old" }]) }).addRegistrant("12345678901", { email: "a@example.test", full_name: "Asha Rao" });
    expect(had).toEqual({ registrantId: "R5", joinUrl: "https://zoom.example.test/j/1?tk=old" });
    expect(posted).toHaveLength(0);
    const made = await createZoomClient({ env: ENV, fetchImpl: base([]) }).addRegistrant("12345678901", { email: "new@example.test", full_name: "Asha Kumar Rao" });
    expect(made).toEqual({ registrantId: "R9", joinUrl: "https://zoom.example.test/j/1?tk=abc" });
    expect(JSON.parse(posted[0]!)).toEqual({ email: "new@example.test", first_name: "Asha", last_name: "Kumar Rao", auto_approve: true });
    const single = await createZoomClient({ env: ENV, fetchImpl: base([]) }).addRegistrant("12345678901", { email: "one@example.test", full_name: "Madonna" });
    expect(single.registrantId).toBe("R9");
    expect(JSON.parse(posted[1]!)).toEqual({ email: "one@example.test", first_name: "Madonna", auto_approve: true }); // no invented surname
  });
  it("ZM08 rate limits are reported with a wait time; failures never leak Zoom's message or the secrets", async () => {
    const limited = createZoomClient({ env: ENV, fetchImpl: fakeZoom(() => json({ code: 429, message: "daily limit" }, 429, { "retry-after": "120" })).fetchImpl });
    await expect(limited.validateMeeting("12345678901")).rejects.toMatchObject({ status: 429, retryAfterSeconds: 120 });
    const broken = createZoomClient({ env: ENV, fetchImpl: fakeZoom(() => json({ code: 124, message: "secret internal detail sec" }, 400)).fetchImpl });
    const err = (await broken.validateMeeting("12345678901").then(() => null, (e: unknown) => e)) as ZoomError;
    expect(err).toBeInstanceOf(ZoomError);
    expect(String(err.message)).not.toContain("secret internal detail");
    expect(String(err.message)).not.toContain("sec");
  });
});
