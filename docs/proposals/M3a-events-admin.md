# M3a proposal: Events admin core (for owner approval)

Source: OSF repo `v2.0-main`, read this session (migrations 001-011, server.js initDB, outreach-schema.js, client/src/App.jsx). Rules: DC-033 (reuse OSF admin), DC-034 (new Zoom meeting every Friday; jobs only on Friday from 8:45 PM IST).

## 1. What M3a delivers
Super Admin can create, edit, list, archive, trash and restore events; see the roster (attendees) of an event; see past and archived events. Same forms, input names, validation and table structure as OSF. No Zoom calls and no attendance yet (M3b).

## 2. Finding that needs you
The OSF repo does not contain the CREATE TABLE for `episodes`, `students`, `episode_registrations` and `registrations` (they pre-date the repo's migrations; the repo only adds columns). Your Neon JSON has columns but no primary keys, foreign keys, defaults or indexes. I will not guess them.
Ask: run a schema-only dump on Neon (structure only, no rows, nothing personal) and give me the file: `pg_dump --schema-only --no-owner --no-privileges "<NEON_URL>" > osf-schema.sql` then place it at `docs/osf/osf-schema.sql`. Tables created by the repo's own migrations I can take from the repo.

## 3. Tables (schema `osf`, same names and columns as OSF; created by one Prisma migration)
M3a uses: episodes, episode_speakers, speakers, episode_trash, episode_registrations, students, registrations (legacy), site_settings, tips, domains tables from migration 004.
Created now but used later: zoom_registration_jobs, attendance_* (M3b), invite_* (campaigns), speaker_applications, push_*, hall of fame, lounge tables.
`admins` and OSF password hashes are NOT copied: sign-in stays with One's own admin accounts (argon2id + two-step).
The guard test is updated so schema `osf` is allowed for this migration only; `public` OSF tables stay untouched.

## 4. Routes (ops portal, Super Admin only; same paths as OSF)
| Route | OSF page ported |
|---|---|
| /dashboard | Dashboard (upcoming + event list) |
| /admin/episodes/new | AdminEpisodeForm (create) |
| /admin/episodes/edit/[id] | AdminEpisodeForm (edit; locked fields after registrations) |
| /admin/episodes/[id]/attendees | AttendeesPage (roster) |
| /admin/past-events | PastEventsPage |
| /admin/archived-events | PastEventsPage (archived only) |
| /admin/trash | EventHistoryPage (trash) |
Server actions replace the Express endpoints (admin-events.js, episode-trash.js, table-query.js pagination), each with server-side Super Admin check and one shared Zod schema per entity.

## 5. Data copy script (you run it; I never touch Neon or production)
`scripts/osf-copy.ts`: reads `OSF_SOURCE_URL` (Neon, read-only) and `DATABASE_URL` from your environment; dry-run by default (prints row counts only); `--apply` copies in dependency order inside one transaction; safe to re-run; no student data in the repo or logs. Expected counts from your export: episodes 17, students 904, episode_registrations 1184, registrations 384. A test runs it against two local databases with fake rows.

## 6. Tests (written first)
EVT-01..: form validation (IST same-day range, required fields, URL checks), locked after registrations, create/edit/archive/trash/restore, Super Admin only (college admin and signed-out refused), pagination, roster list, copy script on fake data (counts match, re-run adds nothing), migration guard.

## 7. Out of scope for M3a
Zoom, attendance, student-side pages, emails to students, how OSF students map to One members (OQ-29).

## 8. Needs your decision
- A: send `docs/osf/osf-schema.sql` (section 2).
- B: approve same paths as OSF (section 4), or prefix them.
- C: OQ-29 below.
