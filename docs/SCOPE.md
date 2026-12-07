# SCOPE.md: confirmed decisions for DOS Club One (as of 1 Dec 2026)
Source: owner's chat decisions, recorded in the scenarios doc (N01-N11) and plan doc. Anything not here is not approved. Change only via a DECISIONS row.

## Product
One app, `one.descienceosclub.com`, merging OSF (Open Source Friday), SkillsDNA (T-Portal), HackOS (hackathons) and TalentOS. Rs 1000 per student covers 52 weeks (college chapter students; Rs 2500 for a B2C passed-out student, see Chapters). osf.descienceosclub.com stays unchanged except the new join form, payment, result and public certificate verification pages.

## Payments and access
- Colleges pay offline; the Super Admin activates the chapter and its seats. Individuals pay on the OSF site via Razorpay and get a personal invitation email.
- No refunds. 18+. 7-day grace. Fridays free until 25 Dec 2026; paid and invite-only from 1 Jan 2027.
- Invite-only Zoom with a personal join link. One active session per account.

## Roles and sign-in
- Roles: Student, College admin, Super Admin. Super Admin allow-list: info@descienceosclub.com, karthikeyan@originbi.com.
- Students: one-touch Google / Microsoft / GitHub sign-in, invite-only (no create-account), one-time first-time registration. No student password or authenticator pages.
- College admins and Super Admin: username + password + required two-step verification, via unlisted pages. T-Portal auth is the base (argon2, 2FA, sessions, audit log).

## Chapters (N01, N02)
- **College chapter (DC-066, DC-068):** only current students (1st year to final year). Year options when a college adds a student: 1st, 2nd, 3rd, 4th year only. Rs 1000 per student.
- **B2C (DC-068):** a student who is not part of a college chapter; grouped under the common DOS Club chapter. The B2C form is shown in two places:
  1. **OSF website** (campaign sign-ups): five options, 1st to 4th year and Passed out. No price is shown until the year is chosen, then Rs 1000 (studying) or Rs 2500 (passed out), then the payment gateway.
  2. **DOS Club One, renewal only:** an existing student whose licence ended (college not renewed, removed from the next batch, or the term ended) renews for themselves. Options are 1st to 4th year and Passed out, narrowed by the year of joining and course start year already on the profile (a student who joined as 1st year in 2026 and renews in 2028 can choose only 3rd year, 4th year or Passed out; exact rule OQ-49). Renewal is due on the anniversary of the date of joining (joined 15 Dec 2026, renew by Dec 2027). Payment: the existing OSF website payment page only; One sends the student there and the student returns to the matching page on success. If the passing-out year is known and has passed, the price defaults to Rs 2500 with no choice to change it.
- **Checks:** One stores batch, year of joining, year of study, ending year and passing-out year. A student can still be a student after a degree (for example a master's), so for a passed-out claim the proof is checked manually against official records. Owner checks renewals manually, randomly, with no approval queue now (only current students are in scope; flagging may come after 1 to 2 years). The B2C form needs a field for a student who says they are doing a master's.
- **Mandatory profile (DC-069):** a college creates a chapter and adds students by name and email only. After first sign-in the student must complete the profile (year of joining, passing-out year and the other basics) before any other page opens. Not built yet.
Every student belongs to exactly one chapter. A student who registers or upgrades after the chapter expired, or has no college chapter, joins the common DOS Club chapter as an individual. Skills, Insights and Internships read students from chapters (batch = chapter; degree and department from the profile). No student upload or maintenance inside Skills.

## Attendance and certificates
- Attendance: 40+ min = Present + certificate; 30-39 = Present; 10-29 = Partial; under 10 or none = Absent.
- Certificate: per session, random ID, QR, no speaker details on the certificate. Public verification page lives on the OSF website (N04) and shows the episode and speaker.

## Event attendees: members only (DC-235, owner 7 Dec 2026)
- Only people who joined as a member can take part in an event: students of a college chapter, or direct B2C members. Nobody registers without a membership, and there is no public link to join an event. The app has no external attendees, so there is no Add attendee, Import attendees, Attendee contacts list, Student activity list or Campaigns screen (canvas boards 31, 31b, 32, 33 are intentionally not built; board 34 Hall of fame is per event only).
- Members hear about an event by push notification and the WhatsApp group. A member who RSVPs in the app is registered, and Zoom personal invitations go to registered members only.
- Every event keeps an Attendees page (list of registered members) and Meeting attendance (collected from Zoom: joined, minutes stayed, present, partial, absent), with Zoom invitation status, CSV export and the review of Zoom guests who could not be matched. An admin can link an unmatched Zoom guest to an existing registration, combine time, mark a duplicate and adjust attendance; an admin cannot add a person who is not already a member.
- This is complete by design, not unfinished work.

## Modules and navigation (N03, N07, N08)
Super Admin: top bar of modules (Events, Skills, Hackathons, Platform), sidebar shows only the active module's menu, Ctrl K search, favourites; menus come from one registry.
- Events: Run events (Dashboard, Events, Past events, Trash); People (Speakers, Speaker pitches); Community (Tips, Push notifications); Website (Site settings, Domains).
- Skills: Framework (Skills ontology, Announcements); Programs (Internships, Insights). Students, Upload students, Masters, offline workshop attendance are removed.
- Hackathons: Overview, Hackathons (Approved/Scraped + manual review, Add event, Bulk upload), Member library. Interests (master list of themes, tech, format, level), Reports (review of Report and Block). HackOS Students page removed. Scraper and member library stay as they are.
- Student Hackathons (ready at launch, not January; canvas boards 69 to 74): interest-first picks ("Aha picks"), bookmarks, push alerts for new matches, AI team match with masked members, request to join, and after accept the other member sees name, college, LinkedIn, GitHub and Discord; never phone or email. LinkedIn, GitHub and Discord are mandatory to join matching. No mentors. Details in DECISIONS DC-098, DC-099, DC-100.
- Platform: Chapters, Sharing reviews, Issue certificates, Admin users, Audit log, Recycle bin, Account.
- Masters (Platform): Degrees, Departments, Student Statuses and Degree and department links. There is no Institutions master: colleges are created as Chapters (DC-137). Students are mapped to a chapter (`chapterId`, required); the institutions table and `institutionId` are removed (DC-140 to DC-142). Student uploads go into one chosen, existing chapter (DC-141).
- Admin tables: filters behind one Filters button with active chips (N10). Speaker photos from the shared speaker library, starred first (N11).

## Skills student nudges (N06)
Push or in-app suggestions on: a new role, a new skill on the target role, a project or internship added (suggest mapped skills), a finished Friday session. One reminder after 7 days of an incomplete profile.

## Member library (N09)
Shared memory feeding match finder, skill suggestions, hackathon recommendations, career roadmap, limited by consent. ON at launch: those four. OFF: mentor matching, Ask the library. Match finder is free with no limits at the initial stage.

## Schedule
Beta 5 Dec; fully testable 10 Dec; bug fixes only from 12 Dec; dev closes 15 Dec; production 1 Jan 2027. Mobile app / PWA later.

## Technical
Next.js, Prisma, PostgreSQL on Supabase (Mumbai), Vercel (bom1). Code base = T-Portal. OSF Express server stays for Zoom and attendance; Events screens ported later if time allows. New tables in schema `one`. Keep-alive: Vercel cron `/api/keepalive` daily.
