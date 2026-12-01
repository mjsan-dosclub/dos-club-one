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
- OQ-4 OAuth library: the OAuth/OIDC sign-in needs a library (candidates: Auth.js, or `openid-client` with hand-written routes). Neither is on any approved list. Why: hand-rolling OAuth is a security risk. Needs owner approval before install (CLAUDE.md §3). Recommendation: Auth.js with JWT sessions off and our own session table, so single-session and 60-second deactivation checks (I14) stay ours.
- OQ-6 RESOLVED by DC-008 (forwarded invite).
- OQ-7 Docs reconcile: README.md and large parts of docs/TEST_PLAN.md still describe the T-Portal (student password, Authenticator, /student/activate), conflicting with SCOPE.md (students OAuth only; password + 2FA only for College admin and Super Admin). Rewrite or archive before test sign-off. Docs only, no code.
- OQ-8 Student session length is not in SCOPE.md. Provisional 8 h absolute (src/server/identity/session.ts, same as T-Portal admins); no idle timeout yet. Owner to confirm.
- OQ-5 RESOLVED by DC-009 (multi-schema verified: prisma validate, generate and migrate deploy all ran).
| 2026-12-01 | DC-004 | OAuth library: Auth.js (`next-auth` 5.0.0-beta.32, exact pin; beta because v5 is the Next 16 line). Used for the provider handshake only; our own session table keeps single-session and 60-second deactivation checks. Resolves OQ-4. | Owner (chat) |
| 2026-12-01 | DC-005 | Matching: Gmail dots, +tags and googlemail.com normalised; other domains lowercase only. | Owner (chat) |
| 2026-12-01 | DC-006 | Verified email rule from I03, per provider: Google needs email_verified; GitHub needs a primary AND verified address from /user/emails (Auth.js does not check it); Microsoft sends no flag, so its email is never trusted and first sign-in needs an invite or admin approval. Owner may override. | Claude from I03 |
- OQ-5 update: Prisma 7.10.1's bundled schema validator contains the `@@schema` attribute rules [read: prisma/build/prisma_schema_build_bg.wasm], so multi-schema exists in the installed version. Exact datasource syntax (`schemas = [...]`) still [unverified]: `prisma validate` cannot run in this sandbox (engine download blocked). Verify with `npx prisma validate` on the owner's machine before the first migration.
| 2026-12-01 | DC-007 | Security bump approved by owner (chat): next 16.4.0 → 16.4.6 (exact pin, fixes critical RCE/cache advisories); zod, mysql2, deepmerge-ts, fast-uri, prisma patch versions via non-breaking `npm audit fix`. `effect` (Prisma CLI only) documented in SECURITY_EXCEPTIONS.md. | Owner (chat) |
| 2026-12-01 | DC-008 | Invite claim needs a verified provider email equal to the invited member's email (normalised); otherwise needs_approval/invite_email_mismatch. Consequence: Microsoft (never trusted, DC-006) always goes to admin approval even with an invite. Resolves OQ-6. | Owner (chat) |
| 2026-12-01 | DC-009 | M1 tables in schema `one`: members (id reuses the T-Portal student ID, emailKey unique), identity_links (unique provider+providerUserId; unique memberId+provider), invites (token hash only), member_sessions (memberId unique = single active session). Existing models tagged @@schema("public"), no table change. Test setup also drops schema `one` (local *_test DB only). RLS locked down like DEP-1. Roles, chapters and memberships are M2. | Owner (chat) |
