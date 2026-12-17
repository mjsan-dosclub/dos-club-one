# Live test with your own accounts (DC-353 E)
Run this on the live site, not on this machine. Use only addresses you own. Never use a real student's email. Tick each line and write the time next to anything odd.
Menu names below follow the app's routes; where a label may differ, the route is in brackets [unverified label].

## 0. Before you start (5 minutes)
- [ ] Vercel: `ONE_ENV` is `production`, and none of `ONE_LOCAL_TEST` or `ONE_LOCAL_2FA_CODE` exists (they must not be set live; the local sign-in link and the 123456 code only work off the live site).
- [ ] Vercel has `CRON_SECRET`, `APP_ORIGIN` (the live address, https) and the SES settings; the daily job shows a run in Vercel Cron logs.
- [ ] Supabase: write down the backup type and how many days it keeps, in `docs/RUNBOOK.md`.
- [ ] You have two addresses you own that receive mail (for example `you+one@gmail.com` and `you+two@gmail.com`) and a phone with the installed app or PWA.

## 1. Set up the test chapter (Super Admin)
- [ ] Super Admin signs in with two-step (real code from the authenticator).
- [ ] Chapters [/chapters]: create "ZZ Test, do not use", 5 seats, starts today.
- [ ] Add a college admin for it with address one. The invite arrives by email; sign in, set the password and two-step.
- [ ] Interests [Super Admin, Hackathons]: enter the Interests list (OQ-352): Themes Health, Sustainability, Social, Blockchain; Tech AI, Web3, Web, Data, Cyber, Quantum; Format Online, In person; Level Beginner-friendly.

## 2. Add two test students (college admin of the test chapter)
The Super Admin Students page has no Add student button; the chapter adds students.
- [ ] College admin adds student A (address one) and student B (address two).
- [ ] Both invite emails arrive within a minute, from the right sender, with the right logo and a working button. Note the time.
- [ ] Open each invite in its own browser profile (or one normal window and one private window). First sign-in works; the finish-registration form opens; fill it with real details of yours.
- [ ] Super Admin Students list shows both; the DOS Club inbox got two "New registration" emails.

## 3. Event registration and the Join button
- [ ] Both students: Events, open the next real Friday session, press Register. A second click changes nothing.
- [ ] After a few seconds the page shows the personal join notice (not "being prepared" for more than a few minutes).
- [ ] Before 15 minutes to the start the Join button is greyed ("Join opens at 6:45 PM" for a 7:00 PM session). At 6:45 it turns active and opens that student's own Zoom link. Student B cannot use A's link.
- [ ] If it stays "being prepared": check the registration's error in the Zoom job (credentials, meeting settings, rate limit).
- [ ] Super Admin: the two test registrants appear for that session.

## 4. Zing profile and Aha picks
- [ ] Each student: Hackathons, Zing profile. Paste LinkedIn and GitHub without https:// (it saves), fill Discord, turn on matching.
- [ ] Choose interests (Health, AI, Online). Aha picks shows hackathons matching them. Save two.
- [ ] A hackathon that does not match the interests does not appear in Aha picks.

## 5. Team request across two accounts
- [ ] Both open Find your team for the same hackathon. A asks B.
- [ ] B: the bell shows "A teammate request is waiting" within seconds; the email "A teammate request is waiting for {hackathon}" arrives; a push shows on the phone or browser (between 8 AM and 10 PM IST; otherwise it comes at 9 AM).
- [ ] B opens My network: the request is under "requests to you". B accepts (press once, then press again quickly: only one answer counts).
- [ ] A: bell "Your team request was accepted", email, push. My network shows B's LinkedIn, GitHub and Discord.
- [ ] No notification or email names the other student before the accept.
- [ ] Leave one request unanswered for 48 hours: one reminder email on the next 9 AM run, never a second.
- [ ] Turn off "Intro requests and replies" for B and ask again: bell only, no push, no email.

## 6. Report and block
- [ ] A new request from A to B; B reports it (a reason) and blocks A.
- [ ] Super Admin gets the email "Member report R-0001 needs review" at once (check the time), the bell and the push. The email names no student. The button opens the report.
- [ ] Super Admin: Hackathons, Reports shows it; marking it reviewed works.

## 7. Money, certificates, webhook (only if you want them live now)
- [ ] One real small payment through the OSF site: the receipt email and the welcome email arrive, and the student appears in One without help.
- [ ] A rejected joining report (wrong signature) is refused and the log shows `joining_report_rejected` with a reason, no personal data.
- [ ] After a real Friday: attendance appears and a certificate is issued for 40 minutes or more.

## 8. Clean up (same day)
- [ ] College admin: move both test students to the Recycle bin; Super Admin purges them (hard delete) when you are sure.
- [ ] Remove the test college admin; end or delete the "ZZ Test" chapter.
- [ ] Remove the two test registrants from the real Friday session, if Zoom shows them.
- [ ] Super Admin Students list and the totals are back to the real numbers.

## 9. What to report back
Time, window (A or B), what you did, what you expected, what you saw. Anything that took longer than a minute counts as a finding.
