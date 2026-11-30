# DECISIONS.md (append-only; newest row wins; never edit past rows)
| Date | ID | Decision | By |
|---|---|---|---|
| 2026-12-01 | DC-001 | Build DOS Club One on the T-Portal code. T-Portal docs archived in docs/archive/t-portal/. CLAUDE.md, SCOPE.md, PLAN.md, DECISIONS.md replace them. Student auth is OAuth, not password+TOTP (supersedes T-Portal PH2-1..7 for students). | Owner (chat) |
| 2026-12-01 | DC-002 | New Supabase project `dos-club-one` (ref weknrecbgysmfoexzgvm, ap-south-1). Free plan while building; Pro before 10 Dec testing. Daily keep-alive cron. | Owner (chat) |
| 2026-12-01 | DC-003 | Repo https://github.com/mjsan-dosclub/dos-club-one; Claude GitHub app granted. Owner enters all env vars in Vercel. | Owner (chat) |

## Open (TODO QUESTION)
- OQ-1 Shared database: the plan says OSF and One share one database, but the new Supabase project is empty. Decide: migrate OSF tables into it, or One reads OSF through another route. Blocks the OSF join/payment/verify pages and certificates, not student sign-in.
- OQ-2 Email sender service for invitations (provider and sending domain).
- OQ-3 HackOS export of the 58 approved events, DPDP privacy text and terms, certificate font and wording.
