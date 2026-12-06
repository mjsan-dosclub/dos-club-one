# STUDENT MOBILE APP: design artifacts (DC-229)

Design only. No build until the owner approves the boards and a plan. Canvas: "DOS Club One: student mobile app (Flutter app and PWA)", https://claude.ai/artifact/Q3oUKuMhMovyrQkRddkq5w. Frame 390 x 844 (phone), same OSF theme as the web (Space Grotesk, JetBrains Mono, #F4F7F9, #10222B, green #2F8A36, blue #1593C3, pill buttons, 44 px touch targets). Brand: the DOS Club logo (public/brand/dos-club-logo.png) followed by "One"; the app is called DOS Club One.

## Decisions (owner, 7 Dec 2026)
- Two targets: a native Flutter app, and an installable PWA for students short of phone storage. Same account, same screens.
- Sign-in is the same as the web. App lock (phone fingerprint, face or passcode) is added on top for smooth use.
- All student screens are drawn first, then development is planned.

## Boards (file prefix M = mobile)
- Access: Main (Welcome and sign in), M02 Invite, M03 First-time registration, M04 Blocked states, M05 Session on another device, M06 App lock setup, M07 App locked.
- Core: M08 Home, M09 Events, M10 Event detail, M11 Certificates, M12 Tips and hall of fame, M13 Notifications.
- Skills: M14 My record, M15 My profile, M16 Career plan, M17 Internships.
- Hackathons: M18 Aha picks, M19 Zing profile, M20 Hackathon detail, M21 Team match, M22 Requests and connections, M23 Saved and alerts, M24 States.
- Account: M25 Passport, M26 Renewal, M27 Renewal states, M28 Payment result, M29 Billing, M30 My profile.
- App: M31 More, M32 Settings, M33 Get the app / add to home screen, M34 Push previews.

## Rules
- Navigation: bottom bar Home, Events, Skills, Hackathons, More. Certificates, Passport, Tips, Notifications, Billing, My profile and Settings are under More.
- Copy comes from the web boards; nothing new except the mobile-only screens (M06, M07, M33, M34, M32, M30) which are proposals.
- Billing is shown only to members who joined on their own (as on the web).
- Payment opens the Open Source Friday payment page, then returns to the app (M28).
- Every list screen has loading, empty and error states (M24, M27, M28 and the state cards).
