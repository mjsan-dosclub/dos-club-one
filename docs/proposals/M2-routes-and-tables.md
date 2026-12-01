# M2 proposal: routes and tables (for owner approval; nothing is built yet)
Scope (PLAN M2): chapters, seats, Super Admin activation, College admin 2FA login, invites. Screens come from the design canvas: 22 Super Admin sign-in, 15 College admin sign-in, 16 two-step code, 17 two-step setup, 18 recovery codes, 39 Chapters, 40 Create chapter, 20 Seats and invites.
Not in M2: canvas 19 College home and 21 Reports, Import CSV, "Bounced" status and "Fix email" (need an email service, OQ-2), Sharing reviews, Admin users, Audit log screen.

## Reuse (no change)
T-Portal admin auth: argon2id passwords, authenticator codes, recovery codes, sessions, 5-wrong-attempts lock for 15 minutes, rate limit, append-only audit log (`admin_users`, `sessions`, `recovery_codes`, `audit_logs`). `scripts/create-super-admin.ts` creates Super Admin accounts.

## Routes (new pages)
| Route | Who | Canvas |
|---|---|---|
| `/ops/sign-in` | Super Admin (allow-list: the two emails in SCOPE) | 22 |
| `/college/sign-in` | College admin | 15 |
| `/chapters` | Super Admin | 39 |
| `/chapters/new` | Super Admin | 40 |
| `/chapters/[id]` | Super Admin (Open button: seats used, term, status, college admin) | none drawn, minimal |
| `/college/seats` | College admin | 20 |
Restyled, not new: `/login/totp` (16), `/enrol-2fa` (17 and 18). The old `/login` redirects to `/ops/sign-in`.
Mutations are server actions or the existing admin API pattern with server-side authorisation on every call.

## Tables and columns
1. `one.chapters` (new): id, kind (COLLEGE or COMMON), name, website, seats (null for COMMON), startsOn, endsOn (start + 52 weeks, stored), paymentRef, adminName, adminEmail, extraEmail, createdBy, createdAt. Status is computed, not stored: Not started, Active, Grace (7 days after end), Expired; the common chapter is "Always on". One COMMON row is inserted by the migration.
2. `one.members`: add `chapterId` (FK to chapters). Seats used = members of that chapter who are not deactivated. A removed student frees the seat; a replacement ends when the chapter ends (term not extended, canvas 20).
3. `one.chapter_admins` (new): adminUserId (unique, FK to `public.admin_users`), chapterId. Links a College admin account to exactly one chapter.
4. `public.Role` enum: add `COLLEGE_ADMIN` (a change to an existing T-Portal enum; no OSF table is touched).
5. `one.invites` (exists): "Copy invite message" issues a fresh one-time link and invalidates the member's older unused one, because only the token hash is stored.

## Build order (each step tests first, then code, one commit per step)
1. Chapter rules (term end, status, grace, seats used) as pure logic. 2. Tables and migration. 3. Create chapter + College admin account. 4. Super Admin and College admin sign-in with the allow-list, lock and audit. 5. Seats: add, invite copy, revoke, remove, free-seat check. 6. Screens to the canvas. 7. Local browser test, verify, one push for M2.

## Questions the owner must answer
1. Recovery codes: canvas 18 shows 6, the T-Portal code issues 10. Which?
2. URLs: are `/ops/sign-in` and `/college/sign-in` acceptable unlisted addresses?
3. College admin first access: the canvas says "private sign-in link" but no set-password screen is drawn, and email is not decided (OQ-2). Proposal: Super Admin sees a one-time temporary password after creating the chapter and hands it over; the admin must change it at first sign-in, then sets up two-step verification (as the T-Portal code already does).
4. Invite link validity (days) and the WhatsApp message wording.
5. "Super Admin is told" after 5 wrong codes: proposal for M2 is an audit-log entry only (no email until OQ-2 is decided).
6. Defer Import CSV and Bounced/Fix email until the email decision?
