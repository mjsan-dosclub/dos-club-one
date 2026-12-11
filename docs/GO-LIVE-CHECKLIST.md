# Go-live checklist: renewals and the open items

Written 6 Dec 2026 from the build state at commit a7fcc4c. The database move from Neon is a separate list: docs/CUTOVER-CHECKLIST.md.

Owner runs section A. Nothing here is a secret: never paste keys or passwords into chat. Items marked **[you fill]** are things only the owner knows. Tags: [ran] checked by running it, [read] read in the code or docs, [unverified] not checked.

## A. Owner steps (only you can do these)
- [ ] Backfill: if any live student has no chapter, run `scripts/backfill-student-chapter.ts` against the live database first (it counts only without `--yes`). The migration `20261205220000` refuses to run until every student has a chapter. [read]
- [ ] `npm run prod:migrate`. I do not know which migrations production already has. The newest ones are `20261205200000` to `20261205220000` and `20261206100000` to `20261206170000`; check what is pending with `prisma migrate status` against production first. [unverified]
- [ ] Set the environment variables on Vercel: `RENEWAL_PAY_URL`, `RENEWAL_WEBHOOK_SECRET`, and the SES email settings. **[you fill: values]** [read]
- [ ] SES delivery and bounce notices (needed for "Delivered" on the email test, the blocked list and bounced reminders): create or pick the SNS topic in ap-south-1; set `SES_SNS_TOPIC_ARN` on Vercel to its ARN and redeploy; then subscribe `https://one.descienceosclub.com/api/webhooks/ses` (HTTPS, raw delivery off) and check it says Confirmed; then point the SES sending identity (or Configuration Set) Delivery, Bounce and Complaint feedback at that topic. Found 6 Dec 2026: no subscription existed. [read]
- [ ] OSF joining payment: `JOINING_WEBHOOK_SECRET` is set on One and OSF (done). After you deploy One, give docs/OSF_JOINING_BRIEF.md to the OSF session. Test one payment end to end with a test address. [unverified]
- [ ] OSF email through One (DC-231): after deploying, run `npm run prod:migrate` (new migration `20261207100000`), then give docs/OSF_CENTRAL_EMAIL_BRIEF.md to the OSF session. SES must be out of the sandbox with a quota that fits invitation batches (50 per batch). The same JOINING_WEBHOOK_SECRET signs every call. [unverified]
- [ ] Billing settings (Super Admin): fill the legal name, address and contact email for receipts. The Contact DOS Club button on the college Subscription page stays hidden until the contact email is set (OQ-191).
- [ ] Deploy One, then tell the OSF team to start boards 56 and 57 from `docs/OSF_RENEWAL_BRIEF.md` (the three read endpoints are built).
- [ ] Rate card: confirm the studying price (Rs 1000) and the other prices in Billing settings.

## B. Smoke test on the live site (use `@example.test` accounts, then remove them)
- [ ] Super Admin: Chapter renewals list opens, CSV downloads, Renew opens the four cards.
- [ ] Record a renewal with enough seats: chapter term and seats change at once; the college admin's Subscription page says No choice needed.
- [ ] Record a renewal with fewer seats than students: it waits as pending; the college admin chooses, saves and confirms; the chapter then shows the new term and seats.
- [ ] A student who was not kept: still signs in until the new term start; from that day sees the Expired card with Join on OSF; the Passport shows Expired.
- [ ] A student renewal on /renew: claim a master's price, Super Admin decides it under Renewal reviews, the student pays on the OSF page, the webhook marks it paid.
- [ ] Billing (student) shows the payment and the receipt PDF downloads.
- [ ] Verified locally on a throwaway copy on 6 Dec 2026 for the Super Admin to college admin to student path [ran]; the live payment page and the webhook against the real payment site are [unverified].

## C. Not built yet (decide: build before go-live, or accept)
- [x] Reminder emails at 30, 14, 7, 1 and 0 days and the bounce flag are built (DC-206). They need `CRON_SECRET` set and the daily cron running, the SES bounce topic set, and the Billing settings contact email filled for the team copy. Wording is still unreviewed (OQ-195).
- [x] Email to the college admin when a renewal is recorded or waits for their choice is built (DC-208). Wording is unreviewed (OQ-196).
- [x] Certificate issued and payment failed emails are sent (DC-209). Approval request/result and paid welcome have no trigger yet (OQ-197).
- [ ] Corporate payments in Payment history (OQ-182).
- [ ] Delete the ID card when a membership expires (OQ-181).
- [ ] Real email sending is untested end to end. [unverified]

## D. Questions waiting for your answer (docs/DECISIONS.md)
- [ ] OQ-177 degree levels for the master's claim. OQ-178 price row labels and the Contact support button. OQ-179 should ended states block other pages.
- [ ] OQ-180 reason length and the View panel for decided claims. OQ-181, OQ-182, OQ-183 (two GSTIN fields).
- [ ] OQ-184 receipt number format, OQ-185 receipt for the joining payment row (both DC-198). OQ-186 is closed by DC-199.
- [ ] OQ-187 to OQ-189, OQ-195, OQ-196, OQ-197. (OQ-192 is answered by DC-208.) (OQ-187 is answered by DC-206. OQ-190 and OQ-191 are answered by DC-204.)
- [ ] OQ-168 second table on board 39.

## E. Older work still open
- [ ] Design fidelity pass paused on boards 40 and 51 to 54.
- [ ] Boards 31 to 34, 41 to 43, 48 and 55 are not built and need your approval first.

## F. After go-live
- [ ] Watch the first day: renewals recorded, webhook calls, expired-student sign-ins.
- [ ] Update `docs/PROGRESS.md`.
