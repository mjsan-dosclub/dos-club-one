# Runbook (for whoever looks after DOS Club One)
Tags: [read] seen in this repo, [unverified] must be checked by the owner in the provider's dashboard before launch.

## What runs where
- One (this app): Vercel [read: vercel.json, VERCEL_ENV]. Database: Supabase [doc: owner, 16 Dec 2026]. Email: AWS SES [doc: owner]. Payments: Razorpay through the OSF site (Render) [doc: owner].
- Daily job: `/api/cron/nudges` at 03:30 UTC = 09:00 IST, protected by `CRON_SECRET` [read: vercel.json]. It sends reminders, push nudges and the ID-card clean-up.
- Payment confirmation: OSF calls `POST /api/webhooks/joining` signed with `JOINING_WEBHOOK_SECRET` [read].

## Something is wrong: where to look
1. A student says "we are confirming your payment" and nothing arrives: Vercel logs for One, search `joining_report_`. `joining_report_ok` = One took it. `joining_report_rejected` with `bad_signature` = the secret differs between OSF and One; `bad_request` = OSF sent a body One does not accept; `not_set_up` = `JOINING_WEBHOOK_SECRET` is missing on Vercel. No line at all = OSF never called One: check the OSF (Render) logs and Razorpay's webhook page.
2. Emails missing: SES console (sending quota, bounces, suppression list) and the One page Email > Blocked addresses.
3. A page shows an error: Vercel logs, search the time. Logs hold ids and error codes only, never personal data.
4. Daily job did not run: Vercel > Cron Jobs > last run; run it by hand with the `CRON_SECRET` bearer header.

## Database (Supabase) [unverified: confirm the plan and settings in the dashboard]
- Backups: open Supabase > Database > Backups and note (a) whether daily backups are on for this plan, (b) the retention days, (c) whether point-in-time recovery is enabled. Write the answers here: ______.
- Before any migration: take a manual backup first (Supabase dashboard, or `pg_dump` from a machine that can reach the database). The owner runs `prod:migrate`; never run migrations from a Claude session against live (CLAUDE.md section 7).
- Restore: restore into a NEW project or database first, check it, then switch `DATABASE_URL` on Vercel. Never restore over the live one without a fresh backup of it.

## Roll back a bad release
- Vercel > Deployments > pick the last good one > Promote to Production (instant, code only) [unverified: confirm in the dashboard].
- A migration cannot be undone by promoting an older deployment. Migrations here only add tables and columns, so the old code keeps working with the new schema; if a migration itself is wrong, restore from the backup taken before it.

## Before launch day
- One real small payment end to end, one real email through SES, one rejected report (send a bad signature to the webhook and see `joining_report_rejected`).
- Set the Interests list (Master data): THEME Health, Sustainability, Social, Blockchain; TECH AI, Web3, Web, Data, Cyber, Quantum; FORMAT Online, In person; LEVEL Beginner-friendly.
- Make sure `ONE_ENV=production` and no `ONE_LOCAL_*` variable is set on Vercel (the local two-step code and sign-in link are off unless those exist).
