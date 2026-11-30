# PROGRESS.md (one line per finished task: date, task, tests run, result)
- 2026-12-01 M0: base copied from T-Portal, keep-alive route + cron, docs and guardrails rewritten.
- 2026-12-01 M0: guard tests GRD-01..12 [ran] 11 passed (npx vitest, guard files only). DB-backed tests and prisma generate not run here: embedded Postgres lacks a system library and the xlsx package host is blocked in this sandbox; run npm run verify on your machine or CI.
- 2026-12-01 M1 step 1: identity resolver `src/server/identity/resolve.ts` (pure logic) for scenarios I01, I03, I04, I07, I10, I14 (sign-in part). [ran] vitest guard+identity files: 19 passed, tsc strict on the module clean. Not yet: OAuth wiring, DB tables, UI, I02, I06, I08, I11, I12, I13, I15 rate limits.
