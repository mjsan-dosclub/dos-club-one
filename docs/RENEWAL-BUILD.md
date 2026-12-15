# RENEWAL: build instruction for Claude Code (UI follows the canvas boards)

Read CLAUDE.md (section 10 binds), docs/DESIGN-SPEC.md, then DC-150, DC-151, DC-160, DC-161 and DC-162 in docs/DECISIONS.md. Canvas: artifact 94b77583-08d5-49a1-af89-56094da28925, boards `project/<n>-*.dc.html`. Open each board HTML and copy its styles. Do not redesign. Anything the boards and decisions do not cover: `TODO(QUESTION)` in DECISIONS, do not choose.

## Boards to build
| Board | Page | Who |
|---|---|---|
| 94 | Renew your membership (year options, passing-out year, master's checkbox, level, student ID card upload, price, Continue to payment, reminders on Home, locked price, already renewed, ID card review states) | Student |
| 95 | Payment return states (renewed, confirming, not paid, cancelled) and ended states (grace, seat not kept, membership ended) | Student |
| 99 | Billing: membership summary, payment history. Nav item "Billing" shown only to members who joined on their own | Student (B2C) |
| 96 | Subscription: steps, choose students to keep, summary, waiting, nothing to choose, renewed | College admin |
| 97 | Chapter renewals list (status, seats used, email log, bounce) | Super Admin |
| 98 | Renewal actions: record renewal, extend term, allow access for a limited time, suspend | Super Admin |
| 100 | Renewal reviews: ID card queue, review panel (Approve, Not approved with reason) | Super Admin |
| 101 | Billing settings: rate card, payment gateway charge, GST switch, receipt details (Platform menu, under Website, after Site settings) | Super Admin |
| 56, 57 | OSF Join shows the three prices by study status; OSF Pay shows price plus gateway charge | Public |
Nav changes: College admin header gets a sixth tab **Subscription** on boards 19, 20, 21, 85, 89 to 93, 96 (build it into the shared College header). Super Admin Platform menu gets **Renewal reviews** under Chapters (add it to the menu registry). Board 93 banner: the 30-day banner has an "Open Subscription" button.

## Look (every page, from the boards)
- Font Manrope (DC-345; was Space Grotesk and JetBrains Mono). h1 32px (student) or 28px (admin), weight 600. Sections 17 to 18px. Body and muted 13px. Table cells 13.5px. Buttons 12.5px weight 600, spacing 0 (DC-345).
- Colours only from tokens (DESIGN-SPEC section 2). Primary button green with white text. Disabled button bg #EEF2F4, text #6B7B84.
- Spacing: main padding 28px 40px, gap 18px between cards, 22px between columns, card padding 22 to 26px, table cells 12px 18px. Copy the exact column widths and alignment from each board.
- Header with the logo image. Loading, empty and error states exactly as drawn. No alert, confirm or prompt.

## Rules (from approved decisions)
- Time: India time only (IST). Renewal dates, reminders and "today" use the IST helpers.
- Student renewal: due on the anniversary of the date of joining. Year options are narrowed by the year of joining and passing-out year on the profile. Board shows 2nd, 3rd, 4th year and Passed out for a student who joined as 1st year in 2026; the exact rule is OQ-112/OQ-120, build it as one pure function with tests and flag it as TODO(QUESTION).
- Price (DC-162, rate card, all without GST): studying Rs 1000; passed out under 1 year Rs 2500; passed out over 1 year Rs 5000; corporate Rs 25,000 (payment only, see below). A master's student pays Rs 1000 after the ID card is approved. The price comes from the Billing settings table (101), never a literal in code. The passing-out year and year of study are locked at renewal: the student cannot change them there, so the price cannot be lowered by editing them. The registration form asks year of study (1st to 4th) and year of passing (2026, 2027, ...); year of passing is stored once and never editable afterwards. The tier comes from that year; the cut-off follows the calendar, never the academic or financial year, counted from the day the student joins or renews (IST). Checked at every renewal and at joining (DC-165): passing year equal to this calendar year or the one before is under 1 year (Rs 2500); an earlier year is over 1 year (Rs 5000). One pure function with tests, using the IST date. A passed-out student not doing a master's pays Rs 5000.
- Master's claim: checkbox plus degree level. The student uploads a student ID card (JPG only, up to 2 MB, DC-162). Check extension, MIME and magic bytes and the size limit. States: Under review, Approved, Not approved with a reason. "Continue to payment" is disabled until Approved. Only Super Admin sees the card. It is kept until the membership expires, then deleted (DC-162). Approve and Not approved are logged and the student is emailed.
- Payment: only on the existing OSF payment page. The student returns to the matching One page (95). Never show card details in One.
- Reminders: emails and a banner on Home at 30, 14, 7 and 1 days and on the day (DC-011).
- Students whose college did not keep their seat show as expired with a Renew membership button (95) and keep certificates and Passport.
- Billing (99): date, what for, price, status, Receipt button for paid rows. Shown only to B2C members. A college-paid student gets no Billing tab and the route refuses them (server side). While GST is off the document is a receipt with the price and the gateway charge; when GST is on in Billing settings it is a tax invoice (DC-162).
- Gateway charge: added to the price on the payment page for individual payments, shown as its own line with the total before the student pays. The percent is set in Billing settings (101), 3% of the price (DC-163), editable in Billing settings. College chapters pay offline: no gateway charge.
- Corporate: a payment record only. No login, no seats, no access. It appears in the Payment history on board 101 with a receipt.
- Rate card: one global table in Billing settings (101). A saved price applies to every new registration and payment; past payments do not change.
- Receipt: PDF with the legal name, address and the GSTIN from Billing settings.
- Billing settings (101): Super Admin only, every change in the audit log. GST is off now; the switch, GSTIN and rate are stored but have no effect until it is on.
- College Subscription (96): the college pays offline, so the page shows the status. When the renewal has fewer seats than students, the College admin chooses who to keep. Nobody is deactivated until they confirm. Not chosen students show as expired. Server side: only the admin's own chapter.
- Super Admin renewals (97, 98): record an offline renewal with new term (starts the day after the old term, 52 weeks), seats, amount received, payment date, reference and note. Amount due is calculated as seats x the studying price (Rs 1000, from Billing settings); if the received amount differs, a note is required and the record is flagged. Extend term needs a reason. Allow access for a limited time needs an end date and a reason, expires by itself. Suspend needs a reason and behaves like Expired with a different message. Every action is logged in the audit log. Adding seats in mid-term (S13) is a separate action and is not part of this task.
- 7-day grace period (D-C) applies after the end date, with banners.
- Server-side authorisation on every route and action. One Zod schema per entity. New tables only in schema `one`; a migration is run by the owner, never by you.

## Definition of done (per page)
1. Playwright computed-style test for the board (font-size, weight, colour, padding, margin, gap, radius, button height against DESIGN-SPEC).
2. 1280px screenshot saved to `docs/shots/<board>-built.png` and a written list of every visible difference from the board in PROGRESS.md (target: none).
3. Tests for the rules above (year function, price lock, proof gate, B2C-only Billing, chapter scoping, grace, audit log).
4. `npm run verify` clean. PROGRESS.md updated.

## Order (one PR each)
1. Subscription nav tab on the College header and board 93 button. 2. Student renewal (94, 95) with the ID card review states. 3. Super Admin Renewal reviews (100). 4. Billing settings (101), then Billing (99) and OSF 56, 57 price display. 5. Super Admin renewals and actions (97, 98). 6. College Subscription (96).

Report per page, max 6 lines: board, test result, screenshot path, differences.
