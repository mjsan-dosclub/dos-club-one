# DOS Club ONE: additive enhancement plan (read-only assessment)

Status: PLAN FOR APPROVAL. No code, schema or flag has been changed. Source: DOS_Club_ONE_Enhancement_Planning_Brief.md (a functional proposal, not a UI spec).
Evidence tags: [read] file read this session, [doc] project document, [unverified] not checked. Dated 9 Dec 2026.

## 0. Summary

- **Buildable now from what we already store:** the 52 Fridays metrics (attendance %, qualified count, streaks, certificate reconciliation), Friday badges, Friday XP and levels, the chapter and "Most consistent" leaderboards, and the derived profile data. All of it can be computed from existing attendance and certificate tables with no new vendor and no new library.
- **Not buildable from what we store:** hackathon participation or finalist results, reviewed contributions, GitHub evidence, comparable ratings. These need new records and owner decisions.
- **One conflict you must settle first:** the brief says certificates need MORE than 40 minutes (40:00 fails). Our code and SCOPE say 40 minutes OR MORE (40:00 passes). See section 2, item A.
- **Mobile:** this repo has no mobile client and no token API. Recommendation: build one shared backend and expose it on the existing web pages first; add a token-authenticated API when the mobile app is ready.
- **Nothing here is in SCOPE.md today** (no badges, XP or leaderboards). CLAUDE.md section 3 means each phase needs a DECISIONS row approved by you before coding.

## 1. What exists today (reusable)

| Need | Existing | Reuse |
|---|---|---|
| Who attended and for how long | `osf.attendance_participants` (join_time, leave_time, duration_seconds, duplicate_of), `attendance_overrides` (admin status), `attendance_syncs` (threshold_minutes, report_complete) [read prisma/schema.prisma] | Source of truth. Read only. |
| Interval merging, no double count | `combinedSeconds()` in `src/lib/event-attendance.ts:51`: overlapping joins count once, gaps do not, duplicates skipped [read] | Reuse as is. Matches the brief's "union of intervals". |
| Present / partial / absent | `attendanceStatus()` same file: present at the event's minimum (default 30), partial 10 to 29, computed when shown, never stored [read] | Reuse. Brief's "attended" maps to present or partial. |
| Certificate | `one.certificates` unique (memberId, episodeId, kind), status ISSUED or REVOKED, `seconds`; rule `earnsCertificate = seconds >= 40*60` (`src/lib/certificate.ts:40`) [read] | Authoritative for "qualified". Do not duplicate the rule. |
| Member to attendance link | By verified email: `contactOf()` in `src/server/student-sessions.ts:28` (no foreign key) [read] | Reuse. Unmatched Zoom guests stay unmatched. |
| Events | `osf.episodes`: event_date, is_active, is_test, archived_at [read] | Denominator source. No chapter column, no "Friday" flag, no cancelled flag. |
| Chapters and roles | `one.chapters` (startsOn, endsOn = 52-week term), `Member.chapterId`, `ChapterAdmin`, roles SUPER_ADMIN, ADMIN, VIEWER [read] | Chapter filters and permissions. No student-ambassador role found in the model list. |
| Skills DNA | `StudentSkill` (selfLevel, verifiedLevel, verifiedById, verifiedAt), `OntLevel` (n, name, description), `OntRoleSkill` (roleId, skillCode, target level), `Student.targetRole` [read] | Self vs verified already separate. Level names and count come from seed data [unverified]. |
| Projects | `StudentProject` with projectType incl. OPEN_SOURCE and HACKATHON, url, skillCodes [read] | Self-entered, no review status. |
| Hackathons | `HackathonEvent` (listing), `HackathonSave`, `TeamRequest` (state ACCEPTED) [read] | Discovery and team requests only. |
| GitHub | Text URL fields only: `Student.githubUrl`, `MemberZing.github`. `IdentityLink` stores provider + providerUserId [read]. No OAuth, token store or sync job. | V0 "self-declared" exists. Nothing verified. |
| Jobs | Vercel crons: keepalive, `/api/cron/attendance` (Friday), `/api/cron/nudges` [read vercel.json] | Reuse for any recalculation. No queue. |
| Nudges | `one.nudges` + `src/server/nudges.ts` | Reuse for streak or badge notices later. |
| Flags | Only an environment guard (`src/server/runtime-flags.ts`) [read] | No feature-flag system: needs a small one (section 4). |

## 2. Findings that change the brief

A. **40-minute rule.** Brief: strictly greater than 40:00. Code `>= 40*60`, SCOPE.md:27 "40+ min" [read]. Under the brief, someone with exactly 40:00 would hold a certificate but not count as qualified. CLAUDE.md says stop and ask: I will not pick. Recommendation: keep the existing rule (certificate stays the single authority) and drop "strictly greater".
B. **"Present" is 30 minutes, not "any join".** The brief's "attended = at least one interval" differs from our present (30) and partial (10 to 29). Recommend attended = present or partial; absent (under 10) is not attended.
C. **What counts as a held Friday.** Episodes have no cancelled or Friday flag. Candidates: not is_test, is_active, not archived, date in the programme window. Needs your rule. SCOPE says Fridays are free until 25 Dec 2026 and paid from 1 Jan 2027, so edition 1 start is also a decision.
D. **"Edition" vs chapter term.** Chapters run 52 weeks from their own start date, and events are not chapter-specific. "52 Fridays" can mean the programme calendar or each chapter's term. Needs your choice; the denominator depends on it.
E. **Hackathon results do not exist.** Only listings, saves and accepted team requests. Participation, completion and finalist XP need new records entered by admins or organisers.
F. **No GitHub integration.** The brief allows only one new external integration (GitHub). It is a real gap, so it is a new integration needing your approval.
G. **Brief's examples contain inconsistencies** (its own text notes some). Example 86 engagement vs formula 83; fine, as long as tests use the formula.
H. **Time:** all windows, streaks and "per day" counts use IST (CLAUDE.md DC-156), matching the brief's Asia/Kolkata recommendation.

## 3. Capability by capability

| Capability | Verdict | Smallest additive change |
|---|---|---|
| 52 Fridays metrics | Derivable now | Pure functions in `src/lib` (tested) + read function in `src/server`; no new table. |
| Friday badges, streaks | Derivable, store awards | Badge definitions in code (versioned); one `badge_awards` table (unique member + badge + scope). Streak computed, not stored. |
| XP and levels | Partly derivable | Friday and onboarding XP derivable from attendance, certificates, StudentProfile. Others need evidence. Store an `xp_ledger` (unique source key) so revocation and policy versions are auditable. |
| Enhanced profile data | Derivable | One read model assembled from the above plus Skills; null (not 0) when unknown, with asOf and policyVersion. |
| Skills DNA verification | Partly | Reuse `verifiedLevel`. Map brief's L0 to L5 onto existing ontology levels; do not overwrite. Role alignment needs weights (`OntRoleSkill` has no weight): default equal weights or add a column. |
| Leaderboards | Derivable | Read-only ranking over the same read model. New opt-in consent field (nothing exists). |
| GitHub verification | Gap | New opt-in link, evidence table, sync job. Phase last. |
| Contribution score | Gap | Needs reviewed evidence records and a review workflow. |
| Capability rating | Defer | No comparable assessments exist. |

## 4. Data and API changes (proposed, none made)

All in Postgres schema `one`. Additive and nullable; never touch OSF tables (guard test).
1. `badge_awards` (id, memberId, badgeKey, scope, earnedAt, evidence json, status, revokedAt/Reason, policyVersion). Unique (memberId, badgeKey, scope).
2. `xp_ledger` (id, memberId, ruleKey, sourceKey UNIQUE, points, status, policyVersion, occurredAt, revokedAt/Reason). Floor at zero on read.
3. `member_visibility` (memberId, leaderboardOptIn, shareProfile, updatedAt). Default off.
4. Feature flags: env vars read on the server (`ONE_FF_FRIDAYS`, `_BADGES`, `_XP`, `_LEADERBOARD`, `_GITHUB`); no new service. [new env names need your OK; you enter values]
5. Later: `evidence` (type, source, sourceId unique, status, reviewer, visibility) and `github_accounts` (memberId unique, providerUserId numeric, consentAt, lastSyncAt, status; tokens, if any, encrypted).
6. API: extend the existing student JSON under `/api/student/me/*` with a `progress` read endpoint and a Super Admin / college-admin aggregate endpoint. Existing routes and fields unchanged; flags off = no change.

## 5. Calculation rules (pending your decisions)

- Qualified = existing certificate rule (see 2A). Attended = present or partial. Denominator = eligible held episodes (2C) in the member's membership window; late joiners are not penalised.
- Attendance % = attended / eligible held. Qualified % = qualified / eligible held. Average duration = mean(min(seconds, scheduled) / scheduled) over attended. Null when denominator is 0.
- Streak: consecutive qualified eligible held Fridays; an eligible missed or partial one breaks it; future, cancelled, ineligible do not.
- Engagement (last 12 eligible held): 100 x (0.6 Q + 0.2 A + 0.2 D); provisional under 4.
- XP: pilot values from the brief section 7 (need approval). Level = 1 + floor(xp / 500).
- Friday badges: 10, 20, 30, 40, 52 qualified distinct sessions in the edition.
- Chapter score, tie handling (1,2,2,4), minimums (10 members, 4 held sessions) as in the brief; no bottom-performer lists.
- Skills alignment: validated = 100 x sum(w x min(V/T,1)) / sum(w), unverified counts 0, coverage reported; null with no role mapping.
- Every calculation is a pure function with unit tests for 40:00, 40:01, overlaps, late join, zero denominator, ties and idempotent replay.

## 6. Impact on deployed modules and rollback

- Attendance, certificates, Zoom sync, sign-in, Skills and hackathon flows are read only inputs: no write path changes. Flags off = identical behaviour.
- New tables only; no destructive migration. Rollback = turn the flag off; tables stay.
- Shadow mode first: a script computes all metrics from history and prints a reconciliation (our qualified count vs certificates issued) with no student-visible effect. No certificates or emails are re-sent.
- Backfilled XP and badges only after you approve the cutoff.
- Privacy: ranks only for opted-in members; no email, phone or unconsented GitHub handle; admins see aggregates.

## 7. Mobile-first feasibility

No mobile client in this repository. `osf.mobile_devices` holds Android push tokens only [read]. Sessions are cookie-based; there is no bearer-token API [read src/server/auth]. SCOPE says "Mobile app / PWA later" [doc].
Recommendation: web-first exposure on existing member pages using existing components, one shared backend contract. Add token-authenticated read endpoints when the app is ready (estimate in section 8). I cannot confirm whether a separate mobile app repo exists: [unverified], please tell me.

## 8. Priorities and effort

Assumptions: one developer who knows this codebase; includes tests, docs and the CLAUDE.md loop; UI reuses existing components; excludes owner decision time and design. Days are working days.

| # | Workstream | Effort | Depends on |
|---|---|---|---|
| 0 | Owner decisions (section 10) + DECISIONS rows | 1 to 2 | you |
| 1 | 52 Fridays read model, shadow reconciliation report, aggregate endpoint | 6 to 8 | 2A, 2C, 2D |
| 2 | Student progress view on web (existing components) + profile read model | 4 to 6 | 1 |
| 3 | Friday badges + streaks | 4 to 5 | 1 |
| 4 | XP ledger (Friday, onboarding, skill validation) + levels | 5 to 7 | 1, XP values approved |
| 5 | Leaderboards (consistent learners, chapter) + opt-in | 6 to 8 | 1, privacy decision |
| 6 | Skills DNA verification stages + role alignment | 6 to 8 | level mapping |
| 7 | Mobile token API for the above | 8 to 12 | mobile app status |
| 8 | GitHub opt-in link and public evidence | 10 to 15 | approval of new integration, scopes checked against GitHub docs |
| 9 | Hackathon participation, projects review, contribution score | 8 to 10 | evidence workflow decisions |
| 10 | Capability rating | not estimated | comparable assessments |

Suggested first release: workstreams 0 to 3 (about 15 to 21 days), then 4 and 5. GitHub, contribution and rating wait.

## 9. Tests and acceptance

- Unit: formulas and boundaries (40:00 vs 40:01 by the approved rule), overlaps, late enrolment, zero denominator, ties, level maths, alignment example 62.5 percent.
- Integration (existing test DB pattern): idempotent replay, revoked certificate recalculates, cross-chapter access refused, opt-out removes from boards, flags off = existing responses unchanged.
- Contract: legacy `/api/student/me/*` responses byte-compatible.
- Reconciliation gate: shadow qualified counts equal issued certificates for sampled episodes before any student sees a number.
- Security: server-side authorisation on each route, Zod schemas, no personal data in logs.
- UI (when built): Playwright computed-style test, 1280px screenshot, loading, empty and error states per CLAUDE.md section 10.

## 10. Decisions needed from you before coding

1. 40-minute rule: keep "40 or more" (recommended) or change to "more than 40" (touches certificates and SCOPE).
2. What is an eligible held Friday, and does the 52 count follow the programme calendar or each chapter's term?
3. Attended = present or partial (recommended)?
4. XP values, badge thresholds and the engagement formula weights: accept the brief's pilot values?
5. Leaderboards: default off with opt-in? Which boards first? Do students see their own rank only, or the top list?
6. Is a feature-flag approach with env vars acceptable?
7. GitHub: approve a new integration, and its scope (link only, or public contribution evidence)?
8. Historical backfill: approve a cutoff, or start counting from launch?
9. Does a mobile app exist outside this repo, and who builds its token API?
10. Skills level mapping (brief L0 to L5 vs our ontology levels) and role skill weights.

## 11. Owner answers (9 Dec 2026, DC-251) and what they change

- 40-minute and attended rules: keep current. Sections 2A and 2B are closed. No held-Friday exclusions are needed (nothing is cancelled), so every non-test Friday session in the window is eligible.
- Hackathons: students enter participation and results on their Skills profile page. These are self-entered (verification tier V0). They can earn participation XP only if you accept self-entered evidence, otherwise they wait for a reviewer. Needs a small new record (hackathon entry: event, role, result, link) in the Skills profile, using the existing profile pattern (`StudentProject` already has a HACKATHON type to build on).
- GitHub: optional, shown only to those who connect. Repository read access is a bigger permission than link-only: it must be requested at connect time with a clear consent text, revocable, and its scopes checked against GitHub's current documentation before coding. Students outside software are never asked.
- Badges, XP, streaks, leaderboards: approved in principle; values and privacy still open (OQ-234).
- Mobile: web first.

### Skills DNA: how it would be used (for your decision)

What exists: a student picks a target role, rates themself 0 to 6 on each skill (self level), and an authorised admin can record a verified level (0 to 6) with their name and date [read src/server/profile.ts:160]. Nothing asks a student to do anything beyond that today.
Proposed simple use, no new workflow:
1. Student: pick a target role and rate the role's skills (existing). One nudge after a finished Friday session already exists in SCOPE.
2. Admin: set the verified level after seeing evidence (a project, a session, a test). Only this level counts as validated.
3. Student sees two numbers per role: "declared fit" (from self levels) and "verified fit" (from verified levels), plus the biggest gaps. The ONE-specific badge "First Step" is earned by completing step 1.
4. Friday attendance never changes a skill level.
Decide whether you want this simple version first. A reviewed-evidence workflow and the brief's L0 to L5 stages can follow later.
