# Push notifications for the phone app (proposal, not built)

Status: PROPOSAL for owner approval. Nothing here is built. It answers OQ-318 and part of OQ-67. Wording comes only from board M34 (Push previews) and the decisions named below; anything else is marked as a question.

## 1. What exists today (read from the repo)

- Browser push for students exists (DC-076): a button on Home, service worker, table `one.member_push_subscriptions`, a daily nudge job (`/api/cron/nudges`, 03:30 UTC) that sends one push summing up new nudges. Outside the live site only test-list addresses receive it (DC-061 rule).
- Browser push for the Super Admin exists (DC-109) and a Push module with history exists (DC-052).
- Not built: pushes for new matching hackathons, deadline reminders and intro requests. The switches on board 74 are saved but nothing is sent (OQ-67).
- Phone app: Settings "Push notifications" is drawn but inactive (OQ-318). No device table and no device route exist (`/api/mobile/devices` answers 404 on the live server).
- Fair-use limits already approved for hackathon pushes (DC-099): at most 2 a day, quiet hours 10 PM to 8 AM, weekly digest option.
- Silent events send no push (DC-051).

## 2. What the owner drew (board M34)

Seven previews, each opens the right screen:

1. Session starts soon: "EP 21 starts at 7 PM. Join opens at 6:45 PM."
2. Your certificate is ready: "EP 20 · Download it or add it to LinkedIn."
3. New role: Data Engineer: "Come check your skills. See how ready you are."
4. Your project maps to a skill: "Sales dashboard" matches SQL and Data visualisation. Add them?
5. EP 24 completed: "Update your skills while it is fresh."
6. New for education: "Sample Hackathon Seven is beginner-friendly and online. Tap to see why it fits you."
7. Your membership ends in 7 days: "Renew to keep your sessions, certificates and Passport."

"When we nudge" table on the same board: a new role is added (push, bell and banner); a new skill is added to your target role (push and bell); you add a project or internship (in-app suggestion only); you finish a Friday session (in-app suggestion only); profile has gaps for 7 days (push, once).

Note: previews 4 and 5 are drawn as pushes, but the table says in-app only for those two triggers. See question Q3.

## 3. Proposal

### 3.1 Delivery service
Firebase Cloud Messaging (FCM). One service reaches Android now and iPhone later (iPhone delivery goes through Apple's push service, which Firebase relays to). Browser push stays as it is, no change.

### 3.2 Server (new, needs approval as a table and routes)
- New table `one.member_devices`: member, device token (unique), platform (android or ios), app version, created and last seen. One row per phone. Because the phone app keeps one signed-in device at a time, a new sign-in replaces the member's older row.
- New routes under `/api/mobile`: register or refresh a device token, and remove it on sign-out. Same bearer-token check and the same rate limits as the other member routes (DC-343).
- One sender module that sends to a member's devices through FCM. Removes a token when FCM says it is gone. Does not tell the member anything sensitive: the text is only the board wording above, and the data part carries only which screen to open.
- Rules applied in one place before any send: the test-list rule outside the live site (DC-061), silent events send nothing (DC-051), quiet hours 10 PM to 8 AM IST and a cap of 2 a day (DC-099, proposed to apply to all phone pushes, see Q4), and the member's own Settings switch.
- To avoid a new server dependency, send through the FCM HTTP v1 address with a signed token made from the service account using Node's built-in crypto. The alternative is the `firebase-admin` package. Recommendation: no new server package. Versions are chosen when building, from the package pages, not from memory.

### 3.3 Phone app (needs approval as new dependencies)
- Flutter packages `firebase_core` and `firebase_messaging` (versions picked at build time from pub.dev).
- Asks for notification permission at a moment the owner picks (Android 13 and later need it; iPhone always asks). Settings "Push notifications" becomes live: on, off, and the "Push is blocked" state from OQ-322 when the phone has it off.
- Tapping a push opens the screen named in the data part (the session, the certificate, the role in Skills, a hackathon, Billing). The link allow-list rule from DC-341 applies to anything that is not a known screen.

### 3.4 Triggers, in the order I suggest building them
1. Certificate ready (event: certificate issued).
2. Session starts soon (uses the existing reminder timing; exact time is Q2).
3. Membership ends in 7 days.
4. New role added; new skill added to your target role.
5. New hackathon that fits (needs the board 74 switches to take effect).
6. Profile gaps for 7 days, once.
Each trigger is its own small change with its own test.

### 3.5 What the owner provides (never in chat; the owner enters all keys)
- A Firebase project for DOS Club One.
- Android: the `google-services.json` file for package `com.descienceosclub.one`.
- Server: the Firebase service account as a Vercel environment variable (name to be agreed when building).
- iPhone, later: an Apple Developer account and the Apple push key uploaded in the Firebase console, and the iOS config file.
- Release signing key for the Android release build (already an owner step).

### 3.6 Security and privacy
- A device token identifies one phone. It is stored only for signed-in members, removed on sign-out, removed when Firebase reports it gone, and removed with the member (cascade).
- No push carries a name, score, link with a token, or anything private. Lock-screen text is the board wording only.
- New routes are rate limited and check the bearer token on the server. Tests cover: refused without sign-in, one member cannot register or remove another member's token, a token cannot belong to two members.
- Tests use a fake sender. A real send is checked on a real Android phone with a test member, because the emulator image does not always include Google's push service.

### 3.7 Order of work
1. Server: table, routes, sender with the rules, tests with a fake sender.
2. Android app: permission, token, deep link, live Settings switch.
3. Triggers one by one.
4. iPhone: after an Apple Developer account exists.

## 4. Owner answers (chat, 15 Dec 2026, recorded as DC-346)

- Q1 APPROVED: Firebase Cloud Messaging, table `one.member_devices`, the two device routes, packages `firebase_core` and `firebase_messaging`.
- Q2 ANSWERED: a session sends reminders at 1 day to go, 5 hours, 1 hour, 30 minutes, 10 minutes, and when it has started. (Replaces the single "starts soon" push in 3.4; wording for each reminder is not on board M34, see Q8.)
- Q3 ANSWERED: "Your project maps to a skill" and "EP completed" stay in-app only (as the "When we nudge" table says). Previews 4 and 5 are not pushes.
- Q4 ANSWERED: the limit of 2 a day and quiet hours 10 PM to 8 AM IST apply to phone pushes, but the session-starting pushes may ring inside quiet hours.
- Q5 ANSWERED: phone and browser push have separate switches.
- Q6 ANSWERED: the phone asks for notification permission when the member taps the Settings row.
- Q7 ANSWERED: push only, no extra email.

## 5. Owner answers, second round (chat, 15 Dec 2026, recorded as DC-347)

Owner said "go with your recommendation" on OQ-347:
- Q8 DECIDED: the six session reminders sit outside the 2-a-day cap; the cap counts only the other pushes. Quiet hours do not stop session reminders (Q4).
- Q10 DECIDED: session reminders go only to members registered for that session.

## 6. Still open

- Q9 Wording of the five new session reminders (1 day, 5 hours, 1 hour, 10 minutes, started). Board M34 draws only one ("EP 21 starts at 7 PM. Join opens at 6:45 PM."). I made no recommendation because the wording is copy; the owner gives it or asks for a draft. Not blocking: the server and app work can start first.
