# Cutover checklist: OSF website database moves from Neon to Supabase

Owner runs and watches this (DC-064). Only the OSF server's database connection changes (DC-063). Night: decided after 26 Dec, must be before 30 Dec 2026. Do not pick a Friday (session day).

Items marked **[you fill]** are things only the owner knows. Nothing here is a secret: never paste keys or passwords into chat.

## A. Days before (do not skip)
- [ ] Choose the night and a quiet hour. Tell the team. **[you fill: date, time]**
- [ ] Find where the OSF server reads its database connection (its environment setting on the OSF host). **[you fill: setting name, host]**
- [ ] Save the current Neon connection value somewhere private. It is the rollback.
- [ ] Confirm the OSF server's connection to Supabase uses schema `osf` first (search path set to `osf`), because its queries use plain table names. Rehearse this on a copy first, not on live.
- [ ] Rehearsal passes on a copy: public pages load speakers, tips, settings and episodes; a test registration, a test pitch and a test push subscription appear in One's admin.
- [ ] Take a fresh Neon backup or snapshot (Neon console).
- [ ] Check no Friday session is running during the window.

## B. Cutover night
1. [ ] Put the OSF site in maintenance (or accept a few minutes of no registrations).
2. [ ] Dry run: `npm run osf:copy` and read the counts for every table.
3. [ ] Final pull: `npm run osf:copy -- --apply` (full copy, not `--content-only`).
4. [ ] Run `npm run osf:copy` again. Source and target counts must match on all tables. If not, stop and ask me; do not switch.
5. [ ] Change the OSF server's database setting to Supabase (schema `osf`) and redeploy or restart it.
6. [ ] Keep maintenance on until the smoke test passes.

## C. Smoke test (all five must pass)
- [ ] Home page lists speakers, tips and site settings.
- [ ] Episode list and one episode page open, with cover and speaker photo.
- [ ] Register a test student for a test session; the row shows in One admin.
- [ ] Submit a test speaker pitch; it shows under Speaker pitches in One.
- [ ] Subscribe a test browser to push; it shows in One's Push page.
- [ ] One's student sign-in and Friday Home still work.
- Then remove the test rows (use a test email, `@example.test` style).

## D. Roll back (if any check fails)
1. Set the OSF server's database setting back to the saved Neon value and restart.
2. Anything written after the switch exists only in Supabase. Tell me the time of the switch; I help list those rows.
3. Do not run `osf:copy` again until we agree what to do.

## E. After it works
- [ ] Take the site out of maintenance.
- [ ] Watch the site for the first day (registrations, pitches, push).
- [ ] Stop using `osf:copy`; tell me and I remove it from the docs.
- [ ] Retire the old OSF admin (One's admin replaces it).
- [ ] Set the external per-minute scheduler for `/api/cron/push-reminders` on Fridays with `CRON_SECRET`, if not done.
- [ ] Ask me to update PROGRESS.md and close M5.

## Not verified yet
- The OSF server's exact connection setting name and how it sets the search path: [unverified]. Check on the rehearsal.
- Whether the OSF server's start-up `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE` lines do nothing against the copied tables: [unverified]. The rehearsal must prove it.
