# Kickoff prompt for Claude Code (DOS Club One)
Paste this as the first message in a new Claude Code session opened in this repo.

---
Read CLAUDE.md and docs/SCOPE.md, then docs/DECISIONS.md (Open section) and the last 15 lines of docs/PROGRESS.md. Do not read anything else yet.
Run `npm run verify` and `npx prisma validate`; show the trimmed output. If anything fails, fix it first.
Then continue milestone M1 (docs/PLAN.md): create the sign-in tables in Postgres schema `one` (linked identities, invites, sessions with single-active-session), wire Auth.js (next-auth 5.0.0-beta.32) using src/server/identity/*, and add the "ask your college admin to approve this account" screen. Tests first, scenario IDs in test names (I01..I15, X05). Work to the rules in CLAUDE.md: no new features, no guessing, small commits, update docs/PROGRESS.md.
Stop when M1 is complete and wait for "approved".
---
Open items for the owner: OAuth app IDs and secrets in Vercel (owner enters), OQ-1 shared database, OQ-2 email service.
