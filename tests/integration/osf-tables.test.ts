import { describe, it, expect } from "vitest";
import { db as prisma } from "@/lib/db";

// OSF archive tables (DC-033, DC-036): created in schema `osf` from the owner's Neon dump.
const EXPECTED = [
  "attendance_audit", "attendance_overrides", "attendance_participants", "attendance_syncs", "attendance_tasks",
  "domains", "episode_registrations", "episode_speakers", "episode_trash", "episodes", "hall_of_fame", "invite_batches",
  "invite_campaigns", "invite_delivery_imports", "invite_recipients", "invite_sent_history", "invite_suppressions",
  "lounge_codes", "mobile_devices", "push_notification_history", "push_subscriptions", "registrations", "site_settings",
  "speaker_applications", "speakers", "students", "tips", "zoom_registration_jobs", "admin_login_attempts",
].sort();

describe("OSF archive tables", () => {
  it("OSF01 all 29 tables exist in schema osf and nothing leaked into public", async () => {
    const rows = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'osf' ORDER BY 1`;
    expect(rows.map((r) => r.tablename)).toEqual(EXPECTED);
    const leaked = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('episodes','speakers','episode_registrations')`;
    expect(leaked).toEqual([]);
  });
  it("OSF02 keys and constraints from the dump are kept (unique email, episode number, registration to episode)", async () => {
    const rows = await prisma.$queryRaw<{ conname: string }[]>`SELECT conname FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'osf'`;
    const names = rows.map((r) => r.conname);
    for (const n of ["students_email_key", "episodes_episode_number_key", "episodes_pkey", "episode_registrations_pkey"]) expect(names).toContain(n);
  });
  it("OSF03 row level security is on for every osf table", async () => {
    const rows = await prisma.$queryRaw<{ relname: string }[]>`SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'osf' AND c.relkind = 'r' AND NOT c.relrowsecurity`;
    expect(rows).toEqual([]);
  });
});
