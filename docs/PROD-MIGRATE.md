# Production migration: one browser and one phone together (DC-361)
Migration `20261217100000_one_session_kind`. It touches only the table `one.member_sessions` (schema `one`). You run it, not Claude (CLAUDE.md section 7). Never paste the database address or password into chat.

## What it does (read first)
1. Adds a column `kind` (`WEB` by default) to `one.member_sessions`.
2. Marks sessions that last longer than a day as `PHONE` (phone sessions last 30 days, browser ones 8 hours).
3. Drops the old rule "one session per student" (a unique index on `memberId`) and adds "one per student and kind".
It is not purely additive: step 3 removes an index. So the old code and the new code cannot both run on the new database for long.

## Order matters
- New code on the OLD database: every page that checks a sign-in fails (the code asks for the new column).
- OLD code on the NEW database: a new sign-in fails (the old code relies on the removed index). People already signed in keep working.
- So run the migration first, and let the deploy finish right after. Do not leave a gap of more than a few minutes. Best time: when few students are online (not Friday 6:30 to 8 PM IST).
- If Vercel deploys automatically on every push to main, run the migration the moment the push lands; the build takes a couple of minutes.

## Steps
1. **Back up.** Supabase > Database > Backups: take a manual backup (or `pg_dump` from a machine that can reach the database). Write the time here: ______.
2. **Check the connection string.** `.env.prod.local` on your machine holds the live `DATABASE_URL` (you only; it is never committed). For migrations Prisma needs the direct connection (not the pooled/pgbouncer address) [unverified: confirm in Supabase > Project settings > Database].
3. **See what is pending.**
```bash
node --env-file=.env.prod.local ./node_modules/prisma/build/index.js migrate status
```
Expected: exactly one pending migration, `20261217100000_one_session_kind`. If more are listed, stop and read each one first (docs/DECISIONS.md names the owner who approved it).
4. **Run it.**
```bash
npm run prod:migrate
```
Expected last lines: `Applying migration 20261217100000_one_session_kind` and `All migrations have been successfully applied.`
5. **Check it** (Supabase SQL editor, read only):
```sql
SELECT kind, count(*) FROM one.member_sessions GROUP BY kind;
SELECT indexname FROM pg_indexes WHERE schemaname = 'one' AND tablename = 'member_sessions';
```
Expected: rows of `WEB` and `PHONE` (or none if nobody is signed in), and the index list contains `member_sessions_memberId_kind_key` and not `member_sessions_memberId_key`.
6. **Deploy and test.** Wait for the Vercel deployment to be Ready. Sign in on a laptop, then on the phone app, with the same test student: both stay signed in. Sign in on a second browser: the first browser is told it was signed out; the phone is not.

## If something goes wrong
- The command fails: do not run it again. Send me the exact error text (no passwords). The state may be half applied; Prisma lists it in `migrate status`.
- Sign-in broken after the deploy, migration not run: run it now (step 4).
- Sign-in broken after you promoted an older deployment: do not roll the code back; the old code needs the index this migration dropped. Fix forward, or restore the backup from step 1.
