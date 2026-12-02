import "server-only";
import { eventEnd, eventStart, parseMeetingId, type EventTimes } from "@/lib/events/time";

// Zoom Server-to-Server OAuth client (M3b, DC-034, DC-046). Ported from the OSF server (server/zoom.js). Endpoints and scopes are from Zoom's own docs:
//   token  POST https://zoom.us/oauth/token (account_credentials)          get meeting   GET /meetings/{id}                (meeting:read:admin)
//   report GET /report/meetings/{id} and /participants                      (report:read:admin, Pro plan or higher)
//   registrants GET and POST /meetings/{id}/registrants                    (meeting:read:admin, meeting:write:admin)
// Credentials and tokens stay on the server. Zoom's answers are never logged or shown: they can contain people's details.
export class ZoomError extends Error {
  constructor(message: string, public status = 502, public retryAfterSeconds?: number) { super(message); }
}

export type ZoomParticipant = Record<string, unknown>;
export type ZoomClient = {
  configured(): boolean;
  validateMeeting(id: string, episode?: EventTimes): Promise<void>;
  attendance(id: string, instanceUuid?: string): Promise<{ meetingUuid: string; startTime: string; participants: ZoomParticipant[] }>;
  addRegistrant(id: string, student: { email: string; full_name: string }): Promise<{ registrantId: string; joinUrl: string }>;
};

function meetingId(v: string): string {
  try { return parseMeetingId(v) ?? ""; } catch (e) { throw new ZoomError((e as Error).message, 400); }
}

function rateLimit(res: Response, data: { message?: string }, at: number): ZoomError | null {
  if (res.status !== 429) return null;
  const daily = /daily|24.hour/i.test(String(data?.message));
  const header = res.headers.get("retry-after");
  const seconds = header && /^\d+(?:\.\d+)?$/.test(header.trim()) ? Number(header) : (Date.parse(header ?? "") - at) / 1000;
  // A daily limit has no useful short retry: wait a full day if Zoom gives no reset time.
  const delay = Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : daily ? 86400 : 60;
  return new ZoomError(daily
    ? "Zoom's daily registration limit was reached. The registration stays saved and will retry after the cooldown."
    : "Zoom is temporarily rate-limiting requests. The registration stays saved and will retry after the cooldown.", 429, Math.max(60, delay));
}

export function createZoomClient({ env = process.env, fetchImpl = fetch, now = Date.now }: { env?: Record<string, string | undefined>; fetchImpl?: typeof fetch; now?: () => number } = {}): ZoomClient {
  let token: string | undefined, expiresAt = 0, pending: Promise<string> | undefined;
  const configured = () => Boolean(env.ZOOM_ACCOUNT_ID && env.ZOOM_CLIENT_ID && env.ZOOM_CLIENT_SECRET);

  async function accessToken(): Promise<string> {
    if (!configured()) throw new ZoomError("Zoom credentials are not configured on the server.", 503);
    if (token && now() < expiresAt) return token;
    pending ??= (async () => {
      const res = await fetchImpl("https://zoom.us/oauth/token", {
        method: "POST",
        headers: { Authorization: `Basic ${Buffer.from(`${env.ZOOM_CLIENT_ID}:${env.ZOOM_CLIENT_SECRET}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "account_credentials", account_id: String(env.ZOOM_ACCOUNT_ID) }),
        signal: AbortSignal.timeout(15000),
      });
      const data = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; message?: string };
      const limited = rateLimit(res, data, now());
      if (limited) throw limited;
      if (!res.ok || !data.access_token) throw new ZoomError("Zoom authentication failed. Check the server credentials and app activation.", 503);
      token = data.access_token;
      expiresAt = now() + Math.max(0, Number(data.expires_in ?? 3600) - 60) * 1000;
      return token;
    })().finally(() => { pending = undefined; });
    return pending;
  }

  async function request<T = Record<string, unknown>>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
    const res = await fetchImpl(`https://api.zoom.us/v2${path}`, { ...init, headers: { "Content-Type": "application/json", Authorization: `Bearer ${await accessToken()}` }, signal: AbortSignal.timeout(15000) });
    if (res.status === 401 && retry) { token = undefined; return request<T>(path, init, false); }
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const limited = rateLimit(res, data as { message?: string }, now());
    if (limited) throw limited;
    if (!res.ok) {
      // Only recognised, harmless guidance is shown; never an arbitrary provider message.
      if (Number(data.code) === 300 && /last_name/i.test(String(data.message)) && /required/i.test(String(data.message))) {
        throw new ZoomError("Zoom requires Last Name for this meeting. Provide the student's real surname, or make Last Name optional under Zoom Registration > Questions.", 400);
      }
      throw new ZoomError(`Zoom request failed (HTTP ${res.status}, code ${Number(data.code) || "unknown"}).`, 502);
    }
    return data as T;
  }

  return {
    configured,
    async validateMeeting(id, episode) {
      const d = await request<{ type?: number; start_time?: string; duration?: number; settings?: Record<string, unknown> }>(`/meetings/${meetingId(id)}`);
      if (d.type !== 2 || d.settings?.approval_type !== 0) throw new ZoomError("Use a scheduled, non-recurring Zoom meeting with registration enabled and automatic approval.", 400);
      if (d.settings?.registrants_email_notification !== true || d.settings?.registrants_confirmation_email !== true) {
        throw new ZoomError("Enable Zoom confirmation emails for registrants under the meeting's Email Settings before linking it.", 400);
      }
      if (episode) {
        const start = eventStart(episode), end = eventEnd(episode);
        if (start === null || end === null || Date.parse(String(d.start_time)) !== start || Number(d.duration) * 60000 !== end - start) {
          throw new ZoomError("Zoom date, start time or duration does not match this episode. Update the meeting in Zoom first using IST, then save the episode.", 400);
        }
      }
    },
    async attendance(id, instanceUuid) {
      const ref = instanceUuid || meetingId(id);
      const enc = encodeURIComponent(ref);
      // A UUID that begins with "/" or holds "//" must be encoded twice (Zoom docs).
      const pathId = ref.startsWith("/") || ref.includes("//") ? encodeURIComponent(enc) : enc;
      const detail = await request<{ id?: number | string; uuid?: string; start_time?: string }>(`/report/meetings/${pathId}`);
      if (String(detail.id) !== String(id) || !detail.uuid) throw new ZoomError("Zoom report does not match the linked meeting.", 400);
      const participants: ZoomParticipant[] = [];
      let next = "";
      const seen = new Set<string>();
      do {
        const q = new URLSearchParams({ page_size: "300", include_fields: "registrant_id" });
        if (next) q.set("next_page_token", next);
        const page = await request<{ participants?: ZoomParticipant[]; next_page_token?: string }>(`/report/meetings/${pathId}/participants?${q}`);
        if (!Array.isArray(page.participants)) throw new ZoomError("Zoom attendance report is not ready. Retry later.");
        participants.push(...page.participants);
        next = page.next_page_token || "";
        if (next && seen.has(next)) throw new ZoomError("Zoom returned a repeated attendance page token. Retry later.");
        seen.add(next);
        if (seen.size > 100) throw new ZoomError("Zoom attendance report exceeded the page limit.");
      } while (next);
      if (!participants.length || participants.every((p) => !Number(p.duration))) throw new ZoomError("Zoom attendance is still processing or empty. Retry later; absence has not been recorded.", 202);
      return { meetingUuid: String(detail.uuid), startTime: String(detail.start_time), participants };
    },
    async addRegistrant(id, student) {
      if (!student.email || !student.full_name?.trim()) throw new ZoomError("Student name and email are required for Zoom registration.", 400);
      // Zoom has no idempotency key for this call, so look for an existing registration first (also after a timeout or crash).
      let next = "";
      const seen = new Set<string>();
      do {
        const q = new URLSearchParams({ status: "approved", page_size: "300" });
        if (next) q.set("next_page_token", next);
        const page = await request<{ registrants?: { id?: string; email?: string; join_url?: string }[]; next_page_token?: string }>(`/meetings/${meetingId(id)}/registrants?${q}`);
        const hit = page.registrants?.find((r) => r.email?.toLowerCase() === student.email.trim().toLowerCase());
        if (hit) {
          if (!hit.id || !hit.join_url) throw new ZoomError("Existing Zoom registration is missing its join link.");
          return { registrantId: hit.id, joinUrl: hit.join_url };
        }
        next = page.next_page_token || "";
        if (next && seen.has(next)) throw new ZoomError("Zoom returned a repeated registrant page token. Retry later.");
        seen.add(next);
        if (seen.size > 100) throw new ZoomError("Zoom registrant list exceeded the page limit. Retry later.");
      } while (next);
      const [first_name, ...last] = student.full_name.trim().split(/\s+/);
      const body: Record<string, unknown> = { email: student.email.trim(), first_name, auto_approve: true };
      if (last.length) body.last_name = last.join(" "); // a one-word name is sent as it is, never with an invented surname
      const d = await request<{ registrant_id?: string; join_url?: string }>(`/meetings/${meetingId(id)}/registrants`, { method: "POST", body: JSON.stringify(body) });
      if (!d.registrant_id || !d.join_url) throw new ZoomError("Zoom did not return an approved registration. Check the meeting settings.");
      return { registrantId: d.registrant_id, joinUrl: d.join_url };
    },
  };
}

let shared: ZoomClient | null = null;
/** The Zoom client the app uses. Tests may replace it. */
export function getZoom(): ZoomClient { return (shared ??= createZoomClient()); }
export function setZoomForTests(c: ZoomClient | null) { shared = c; }
