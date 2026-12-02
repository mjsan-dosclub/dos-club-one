# M3c proposal: student side and certificates (for owner approval)

Sources read this session: canvas screens 08 Home, 09 Events, 10 Event detail, 11 Certificates, 28 Issue certificates, 59 Public verify; docs/certificate/SPEC.md (v4); scenarios doc (certificate title J05, certificate rules); SCOPE (attendance and certificate rules); M1 student sign-in code; M3b attendance code.

## 1. What M3c delivers
**Student area** (top bar Home, Events, Certificates; chapter bar "Active · college · valid until"; blocked states already exist from M1)
1. **Home**: "Hello, name"; Next session card (episode, date and time IST, Zoom, Registered badge, "Join opens 6:45 PM", **Join session** button that opens 15 minutes before the start and goes to the student's personal Zoom link); Certificates card (n ready); Skills and Hackathons cards marked "Coming in Jan"; chapter progress (week of 52 from the chapter start); recent sessions with status.
2. **Events**: "Sessions you are invited to" as the shared data table: Session, Date, Status (Registered, Present · N min, Partial · N min, Pending, Absent), Certificate (Download, Needs 40 min, Waiting for Zoom report, No certificate under 40 min), plus the "How attendance is counted" note. One-tap **Register** for an upcoming session.
3. **Event detail**: public recap, attendee lounge (open when the student was present: notes, recording, materials), your attendance and **Download certificate**, speaker card.
4. **Certificates**: card grid (preview, title, session date, issued date, PDF, PNG, Add to LinkedIn; a pending card while waiting for Zoom).
**Super Admin** (Platform module): **Issue certificates** per event (canvas 28): students with time in call, result, certificate status; "Issue N certificates", "Preview one", revoke with a reason, change a name with a reason.
**Public**: **Verify** page (canvas 59): Valid or Revoked, ID, name, certificate title, episode, session date, session, issued date, speaker; no download, no LinkedIn, no minutes; rate limited.
Not in M3c: the notification bell (Push, M4), Skills, Hackathons, Passport (menu items appear when they exist, so no dead links).

## 2. Routes (new; the student paths avoid the admin ones, which already use /events)
Student: `/home`, `/sessions`, `/sessions/[id]`, `/certificates`, `/certificates/[id]/pdf`, `/certificates/[id]/png`. Admin: `/platform/certificates`, `/platform/certificates/[eventId]`. Public: `/verify/[id]`. Menu label stays "Events"; the address is /sessions.

## 3. Tables (schema `one`; no change to the OSF tables)
- `one.certificates`: id, certificate ID (random, unique), kind (Participation or Recognition), member (or speaker), recipient name as printed, certificate title and session date and episode number frozen at issuance, minutes, status (Issued or Revoked), issued at and by, revoked at, by and reason.
- `one.members`: two columns, certificate name and when the student confirmed it (rule: the student confirms the name before the first certificate; afterwards only Super Admin changes it, with a reason).
- A student is matched to their OSF contact by verified email (no new column). Registering for a session creates the OSF contact and registration if they do not exist, so rosters, Zoom links and attendance work as they do for OSF students.

## 4. Decisions for you (my recommendation first)
- **A. Registering for a Friday.** One tap on Register (recommended), or everyone active is registered automatically. Reason: Zoom emails every registrant, allows at most 4,999 registrants per meeting (Zoom docs) and rate-limits calls; one tap keeps Zoom to people who plan to attend and gives each a personal link at once.
- **B. Join link.** Shown only after registering; the Join button opens 15 minutes before the start (canvas). The link is the personal Zoom link already stored from M3b.
- **C. The canvas sentence "a second person using your link is flagged and removed from the call".** No such feature exists in OSF or in what I built. Recommend the card says only "Your join link is personal. Please do not share it." and nothing is promised that is not enforced. Or do you want enforcement built (needs live monitoring, not planned)?
- **D. Issuing.** Manual per event by Super Admin with a preview, as canvas 28 (recommended), or automatic after a complete Zoom sync. Time is counted to the second: 40:00 or more earns it (SCOPE).
- **E. Old sessions.** May students who attended the 20 OSF sessions for 40 minutes or more receive certificates for them once they sign in to One? Recommended yes: it rewards past attendees and helps conversion; Super Admin issues them per event with the same screen.
- **F. Certificate details (OQ-17 to OQ-21), my answers:** verify address `https://osf.descienceosclub.com/verify/<ID>` as SCOPE N04 says, served by One and forwarded from the OSF site; episode not on the certificate face, only in the file name, LinkedIn name and verify page (the approved sample); random ID `OSF-XXXX-XXXX-XXXX` without confusing letters, no episode inside; recipient name printed in capitals as in the sample, stored as the student confirmed it; certificate colours in one palette file with a guard test like the emails.
- **G. How the PDF and PNG are made.** Needs fonts (Lora, Poppins, both free Google fonts, bundled in the repo) and drawing text on your background. No library for this is approved yet. Recommend a short spike first: I test two options on Vercel's free limits (a canvas library to draw the PNG, and a small PDF library that embeds it) and report size and look before adding anything. You approve the exact packages then.
- **H. Add to LinkedIn.** Uses LinkedIn's add-certification link with name, organisation, issue date, ID and verify address. Last on the cut list (CLAUDE.md), so built last.
- **I. Speaker recognition certificates** (SPEC): a second step after student certificates, same screen, for the speakers linked to the event. Recommend after the student ones.

## 5. Delivery in three steps (each tested locally, pushed with your approval)
1. Student area: Home, Events, Event detail, Register, Join session. Needs A to C.
2. Certificates: name confirmation, Issue screen, files, Verify page, student Certificates page. Needs D to G.
3. LinkedIn button and speaker certificates (H, I).

## 6. Tests (first)
Registration creates one OSF contact and registration and queues Zoom once; test events follow DC-051; Join opens exactly 15 minutes before; status and certificate column rules at 39:59 and 40:00; a student only sees their own data; blocked chapter states; certificate ID is random and unique; issue is idempotent; revoke needs a reason and shows Revoked on Verify; verify rate limit; name change needs a reason; the verify page never shows minutes, download or speaker details of other certificates; frozen text does not change when the event is edited.
