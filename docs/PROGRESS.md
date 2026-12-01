# PROGRESS.md (one line per finished task: date, task, tests run, result)
- 2026-12-01 M0: base copied from T-Portal, keep-alive route + cron, docs and guardrails rewritten.
- 2026-12-01 M0: guard tests GRD-01..12 [ran] 11 passed (npx vitest, guard files only). DB-backed tests and prisma generate not run here: embedded Postgres lacks a system library and the xlsx package host is blocked in this sandbox; run npm run verify on your machine or CI.
- 2026-12-01 M1 step 1: identity resolver `src/server/identity/resolve.ts` (pure logic) for scenarios I01, I03, I04, I07, I10, I14 (sign-in part). [ran] vitest guard+identity files: 19 passed, tsc strict on the module clean. Not yet: OAuth wiring, DB tables, UI, I02, I06, I08, I11, I12, I13, I15 rate limits.
- 2026-12-01 M1 step 2: next-auth 5.0.0-beta.32 added (DC-004, lockfile updated with --package-lock-only, not install-tested: xlsx host blocked here). Provider profile mapping with I03/I09 tests. [ran] 23 tests passed.
- 2026-12-01 M1: fixed TS2554 in tests/unit/identity.test.ts (found by owner's npm run verify). Owner run: npm ci ok, prisma validate ok (base schema). Lesson: typecheck test files too before pushing.
- 2026-12-01: moved from chat to Claude Code. KICKOFF.md added; T-Portal kickoff archived.
- 2026-12-01 SEC-10: bumped next to 16.4.6 and audit-fixed zod/mysql2/deepmerge-ts/prisma (DC-007); effect documented as CLI-only exception. [ran] npm run verify: 172 passed.
- 2026-12-01 review notes recorded: OQ-6 forwarded-invite claim risk, OQ-7 stale README/TEST_PLAN. No code changed; OQ-1, OQ-2 still block end-to-end journeys.
- 2026-12-01 DC-008: invite claim now requires matching verified email (I03). [ran] identity tests + tsc, npm run verify: 174 passed.
