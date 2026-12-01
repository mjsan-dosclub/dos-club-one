# M3b proposal: Attendance and Zoom (for owner approval)

Sources read this session: OSF `server/attendance.js`, `server/zoom.js`, `AttendanceTool.jsx`, outreach routes (attendance), SCOPE "Attendance and certificates", DC-034. Vercel facts are from Vercel docs (read through a helper). Zoom report endpoints are NOT yet read from Zoom's own docs; I read them before the first Zoom call is written (CLAUDE.md section 2).

## 1. What M3b delivers
1. **Attendance page** `/events/[id]/attendance` (OSF AttendanceTool, same sections): counts (Present, Partial, Absent, Not synced); filters (search, college, status, joined); one row per registration with minutes, sessions and status; sources panel (Sync from Zoom, import a past report CSV from Zoom, Google Meet or Teams, minimum minutes for Present, meeting instance UUID); unmatched guests with manual matching; duplicate exclude and restore with a note; per-student adjustment (Present, Partial, Absent or back to Zoom evidence) with a reason; audit history; filtered CSV download (cells starting `= + - @` are escaped).
2. **Works on your copied data first.** Episodes already synced in OSF (19) show on this page straight away, before Zoom is connected. Zoom actions stay switched off until the keys exist.
3. **Attendees page extras** deferred from M3a: CSV exports (full roster, WhatsApp opt-in list), Add participant, and the Zoom registration status column with retry.
4. **Zoom connection**: server-to-server client (token, check a meeting, add a registrant and get the personal join link, attendance report). When an episode is saved with a Zoom meeting ID, One checks the meeting is a scheduled, non-recurring meeting with registration on and automatic approval, confirmation emails on, and the same date, start and duration (OSF rules).
5. **Friday job** `/api/cron/attendance` (Vercel cron, secured by `CRON_SECRET`): after the session, syncs attendance for the latest episode and any earlier episode still without a complete sync, and retries pending Zoom registrants. Safe to run twice.

## 2. Status rules (SCOPE, DC-034, OQ-28)
Present: at least the minimum minutes (per episode, default 30). Partial: 10 to 29. Absent: under 10, or no join evidence once a complete report is in. Not synced: no complete report yet. Certificate eligible (used in M3c): 40 or more. Overlapping joins are merged so rejoining is not counted twice (OSF).
Status is worked out when shown, never stored. So the 19 old episodes will show on this basis; OSF called anyone under 30 minutes "Partial", so a student with 5 minutes moves from Partial to Absent. Please confirm (section 6, B).

## 3. Tables and routes
No new tables, no migration: `attendance_syncs`, `attendance_participants`, `attendance_overrides`, `attendance_audit`, `attendance_tasks`, `zoom_registration_jobs` are already in schema `osf`.
Routes: page `/events/[id]/attendance`; downloads `/events/[id]/attendance/export` and `/events/[id]/roster/export`; API `/api/events/[id]/attendance/import` (CSV up to 4 MB; a server action cannot take it); `/api/cron/attendance`. Sync, match, duplicate and adjustment are server actions. All Super Admin only, checked on the server. The Attendance link appears in the events table and the menu.

## 4. Schedule (Vercel Hobby)
Vercel docs: Hobby cron runs at most once a day and "anywhere within the hour" of its time; no automatic retry; may run twice; a function may run up to 5 minutes. The time zone of cron expressions is not stated on the pages I read, so I treat it as UTC [unverified] and make the job check the India time itself: it does work only on Friday after 8:45 PM IST and does nothing otherwise.
Recommended: schedule `0 16 * * 5` (runs between 9:30 and 10:29 PM IST). A slightly later window gives Zoom time to finish its report, and since Hobby cannot retry the same night, the next Friday's run catches up, plus the Sync button works any time. If you prefer the earliest start, `30 15 * * 5` (8:30 to 9:29 PM IST) can fire before 8:45; the job then skips and waits for the next Friday, so I do not recommend it.

## 5. What I need from you
- A Zoom **Server-to-Server OAuth app** in your Zoom account with the scopes I list after reading Zoom's docs. Env names (as OSF): `ZOOM_ACCOUNT_ID`, `ZOOM_CLIENT_ID`, `ZOOM_CLIENT_SECRET`, plus `CRON_SECRET`, in `.env.prod.local` and Vercel. Never in chat.
- Your Zoom plan must allow the reports API (Pro or higher is my understanding, unverified; I confirm from Zoom docs).

## 6. Decisions for you
- **A. Meeting ID:** the admin creates each Friday's Zoom meeting in Zoom and pastes its ID (as OSF does today), or One creates it through the API each Friday? I recommend paste: fewer permissions and no surprises.
- **B. Old episodes:** show them on the SCOPE rules (above), or keep OSF's rule for episodes up to 20 and use SCOPE from episode 21? I recommend SCOPE for all, one rule everywhere.
- **C. Schedule:** `0 16 * * 5` (recommended) or `30 15 * * 5`.
- **D. Scope:** approve sections 1 to 4, in two steps so you can use the page early: (1) Attendance page and exports on copied data, (2) Zoom connection and the Friday job once your Zoom app exists.

## 7. Tests (written first)
Status rules and merged joins; matching by registrant ID or email only; CSV parse and the escape rule; duplicate and manual match survive a re-sync; adjustments need a reason and appear in the audit; Super Admin only; Friday job runs only on Friday after 8:45 IST, is idempotent, rejects a wrong `CRON_SECRET`; Zoom client against a fake server (token, rate limit, paging).
