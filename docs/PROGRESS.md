# PROGRESS.md (one line per finished task: date, task, tests run, result)
- 2026-12-01 M0: base copied from T-Portal, keep-alive route + cron, docs and guardrails rewritten.
- 2026-12-01 M0: guard tests GRD-01..12 [ran] 11 passed (npx vitest, guard files only). DB-backed tests and prisma generate not run here: embedded Postgres lacks a system library and the xlsx package host is blocked in this sandbox; run npm run verify on your machine or CI.
