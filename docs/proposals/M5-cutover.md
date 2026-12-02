# M5 proposal: Cutover before 30 Dec 2026

**Status (DC-062):** owner approved option A (existing OSF website pointed at One's database), content-only copy during beta (`osf:copy -- --content-only`, built and tested), and a cutover before 30 Dec. DC-063: only the OSF database connection moves to Supabase, done manually by the owner after 26 Dec, night decided later. OQ-46 closed (DC-064): the owner runs and watches it.

Facts: DC-060 (Neon runs the OSF site and sessions until 25 Dec; then the new website is enabled and One is the source of truth), DC-058 A, OQ-24, `scripts/osf-copy.ts` (final pull on 25 Dec already planned). OSF public surface read from the OSF repo (server/server.js, server/v2-routes.js).

## 1. What the OSF site does today (all on Neon)
- **Reads:** episodes (list, one, cover, presenter photo), speakers and photos, domains, stats, tips, site settings.
- **Writes:** register for a session (`/api/register`), student lookup, speaker pitch form (`/api/speaker-applications`, reCAPTCHA, alert email), push subscribe and unsubscribe, Android device tokens, lounge codes.
- **Admin:** the old OSF admin. One's admin now covers events, speakers, pitches, tips, settings and push, so the old admin is retired at cutover.

## 2. Two ways to cut over (decision 1)
| | A. Flip the database | B. One serves the public API |
|---|---|---|
| What changes | The OSF server keeps running but connects to One's Supabase database (schema `osf`) instead of Neon. No public code is rewritten. | About 20 public endpoints are rebuilt as One routes (on the OSF host, OQ-24); the OSF website is pointed at them. |
| Effort | Small: connection setting, search path, checks. | Large: every endpoint, reCAPTCHA, rate limits, photos, lounge, mobile push, then tests. |
| Risk by 25 Dec | Low. One switch, one rollback (switch back). | High. Dev closes 15 Dec; this would not be finished and tested. |
| After | Two apps share one database until B is done later. | One app only. |
Recommendation: **A on 25 Dec, B later as its own milestone** (after production on 1 Jan 2027).

## 3. Steps for A (recommended)
1. **Now to 24 Dec: rehearsal.** Run the OSF server locally against a copy of One's database. Check: public pages read speakers, tips, settings and episodes; a test registration, a test pitch and a test push subscription land in `osf`; One's admin shows them.
2. **Compatibility checks (tests):** the OSF server's SQL uses unqualified table names, so the connection must set `search_path` to `osf`; its start-up `CREATE TABLE IF NOT EXISTS` and `ALTER TABLE` lines must do nothing against the existing tables; column types and constraints already match (tables came from the Neon dump).
3. **Cutover day (25 Dec), owner runs:** (a) put the OSF site in maintenance for a few minutes; (b) `npm run osf:copy -- --apply` (final pull, same command as before); (c) compare row counts on all 28 tables; (d) change the OSF server's database setting to Supabase and redeploy; (e) smoke test the five checks from step 1; (f) stop using `osf:copy` and tell me so I remove it from the docs.
4. **Rollback:** switch the setting back to Neon. Anything written in the minutes after the switch is the only thing at risk, so the smoke test comes first and maintenance stays on until it passes.
5. **After cutover:** retire the old OSF admin; push subscriptions, pitches, registrations and attendance are now in one place. The pitch alert email and Sender.net thank-you move to One in milestone B (today One sends the thank-you with Resend).

## 4. Risks I want you to know about
- **Copy overwrites One's data.** Until 25 Dec `osf:copy` overwrites any copied row. A beta student who registers in One (from 5 Dec) writes into `osf.episode_registrations`; a later copy would replace or leave that row inconsistent with Neon. Recommendation: from the beta start, run `osf:copy` only for the content tables (episodes, speakers, tips, domains, settings, students) and not for registrations and attendance, or do not run it at all until the final pull. Please decide (decision 2).
- **Registrations in two places.** Before cutover a student can register on the OSF site (Neon) or in One (Supabase). The final pull merges by id, so a One-made registration and a Neon one can clash. Cleanest: during beta, One students register only for test events, or the final pull is run with One's rows exported first.
- **Dates.** Dev closes 15 Dec and cutover is 25 Dec, so 10 days remain for rehearsal and fixes. Cutover on a Thursday night avoids the Friday session.
- **Push keys.** Existing browser subscriptions only work with the same VAPID keys; you have set them.

## 5. Decisions for you
1. **A (flip the database) now, B later?** Or do you want B before 25 Dec (I advise against it)?
2. **Registrations during beta:** copy content tables only, or no copy until the final pull?
3. **What "enable the new website" means:** is it the existing OSF site pointed at One's database (A), or One's own new public pages at osf.descienceosclub.com (B / OQ-24)?
4. **Cutover time:** which hour on 25 Dec, and who watches the site afterwards?

## 6. Tests (first)
Row-count comparison script output; OSF server smoke test against the copy (read, register, pitch, subscribe); search-path check; One admin sees the new rows; rollback rehearsal on a copy. No code in One changes under A except a small `osf:copy` table filter if decision 2 asks for it.
