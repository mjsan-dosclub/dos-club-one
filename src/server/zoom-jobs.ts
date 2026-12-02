import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { runtimeFlags, zoomMayRegister, type RuntimeFlags } from "./runtime-flags";
import { getZoom, ZoomError, type ZoomClient } from "./zoom";

// Registrant queue (OSF zoom-jobs.js, DC-034). The registration is saved first; Zoom is told afterwards, and Zoom sends the only email.
// On this plan jobs run on Friday night from 8:45 PM India time (and on demand from the admin page), so a failed registration waits for the next run.
type Tx = Prisma.TransactionClient;

export async function enqueueZoomRegistrations(tx: Tx, episodeId: number): Promise<void> {
  await tx.$executeRaw`INSERT INTO osf.zoom_registration_jobs (registration_id, meeting_id)
    SELECT er.id, e.zoom_meeting_id FROM osf.episode_registrations er JOIN osf.episodes e ON e.id = er.episode_id
    WHERE e.id = ${episodeId} AND e.event_mode = 'Online' AND e.zoom_meeting_id IS NOT NULL
    ON CONFLICT (registration_id) DO NOTHING`;
}

type Job = { registration_id: number; meeting_id: string; attempts: number; email: string | null; full_name: string | null; is_test: boolean };

/** Registers waiting students with Zoom, one at a time. Stops the batch when Zoom asks us to wait. Returns how many were registered. */
export async function processZoomJobs(o: { limit?: number; registrationId?: number | null; zoom?: ZoomClient; now?: () => number; flags?: RuntimeFlags } = {}): Promise<number> {
  const zoom = o.zoom ?? getZoom();
  const flags = o.flags ?? runtimeFlags();
  const now = o.now ?? Date.now;
  if (!zoom.configured()) return 0;
  let done = 0;
  for (let i = 0; i < (o.limit ?? 10); i++) {
    const stop = await db.$transaction(async (tx) => {
      const at = new Date(now()).toISOString();
      const rows = await tx.$queryRaw<Job[]>`SELECT j.registration_id, j.meeting_id, j.attempts, s.email, s.full_name, e.is_test
        FROM osf.zoom_registration_jobs j
        JOIN osf.episode_registrations er ON er.id = j.registration_id
        JOIN osf.students s ON s.id = er.student_id
        JOIN osf.episodes e ON e.id = er.episode_id
        WHERE j.status = 'pending' AND j.next_attempt_at <= ${at}::timestamptz
          AND (${o.registrationId ?? null}::integer IS NOT NULL OR e.is_active = TRUE)
          AND (${o.registrationId ?? null}::integer IS NULL OR j.registration_id = ${o.registrationId ?? null}::integer)
        ORDER BY j.next_attempt_at, j.registration_id
        LIMIT 1 FOR UPDATE OF j SKIP LOCKED`;
      const job = rows[0];
      if (!job) return "empty" as const;
      let result: { registrantId: string; joinUrl: string } | undefined;
      let failure: string | undefined;
      let limited: ZoomError | undefined;
      try {
        // Zoom emails every registrant, so a test event (or any event outside the live site) only reaches the owner's test list.
        if (!zoomMayRegister(flags, { email: job.email, isTest: job.is_test })) throw new ZoomError("This email is not on ZOOM_TEST_ALLOWLIST, so it was not sent to Zoom (test event or not the live site).", 403);
        result = await zoom.addRegistrant(job.meeting_id, { email: job.email ?? "", full_name: job.full_name ?? "" });
      } catch (e) {
        if (e instanceof ZoomError && e.status === 429) limited = e;
        failure = e instanceof ZoomError ? `Zoom registration failed. ${e.message}` : "Zoom registration failed. Check Zoom credentials, meeting settings and API availability.";
      }
      if (failure) {
        const delay = limited?.retryAfterSeconds || Math.min(3600, 60 * 2 ** Math.min(job.attempts, 6));
        await tx.osfZoomRegistrationJobs.update({
          where: { registration_id: job.registration_id },
          data: { attempts: { increment: 1 }, invitation_status: limited ? "rate_limited" : "failed", last_error: failure, next_attempt_at: new Date(now() + delay * 1000) },
        });
        return limited ? ("stop" as const) : ("next" as const);
      }
      await tx.osfZoomRegistrationJobs.update({
        where: { registration_id: job.registration_id },
        data: { status: "registered", registrant_id: result!.registrantId, join_url: result!.joinUrl, invitation_status: "zoom_managed", zoom_registered_at: new Date(now()), attempts: { increment: 1 }, last_error: null },
      });
      done++;
      return "next" as const;
    }, { timeout: 60_000 });
    if (stop === "empty" || stop === "stop") break;
  }
  return done;
}
