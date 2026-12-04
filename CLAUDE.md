# CLAUDE.md: rules for building DOS Club One
Read this file and docs/SCOPE.md at the start of every session and after every context compaction. Nothing else is read unless the task needs it (token rule T1).

## 1. Source of truth (priority order)
1. This file  2. docs/SCOPE.md (confirmed decisions)  3. docs/DECISIONS.md (append-only, newest wins)
4. Scenarios doc id bd35620e-ac26-491b-ae5b-8d490c15a750 and plan doc id 5c932482-5588-4dfd-ab20-1adfc85ae386 (read by section, never whole)
5. The design canvas artifact 94b77583-08d5-49a1-af89-56094da28925 (screens)  6. The code.
docs/archive/t-portal/ is reference only. If two sources disagree: stop and ask the owner. Never pick one.

## 2. No hallucination
- Never invent requirements, fields, roles, statuses, routes, env vars, copy text, numbers, dates or business rules. Not written in 1-5 = unknown: add `TODO(QUESTION)` to docs/DECISIONS.md "Open" and carry on with work that does not depend on it.
- Never invent library APIs: open the installed `.d.ts` or `node_modules/<pkg>/docs` before first use. Never pin a version from memory.
- Never claim a test passed, a file exists or a value is set unless you ran or read it this session. Tag claims: [ran] command+output, [read] path:line, [doc] source, [unverified].
- Counts, dates and totals come from running code, never mental arithmetic.
- Fake data only in `prisma/seed.dev.ts` and `tests/fixtures/` (`@example.test`, `+9190000xxxxx`). Never touch real students.
- OSF admin screens and fields are copied exactly from the canvas; do not rename, add or drop fields.

- TIME (strict, DC-156): India time (IST, Asia/Kolkata) only, everywhere. Every day boundary, date, "today", per-day count, schedule and displayed time uses IST. Never a UTC day or a browser/server zone. Use `todayInIndia` (src/lib/chapter.ts) and the IST helpers; a new use of another zone needs an owner-approved DECISIONS row.

## 3. No new features (scope lock)
- Build only what is in SCOPE.md and the milestone in docs/PLAN.md. No "while I'm here" features, refactors or dependencies.
- A change to scope, a route, a table, a dependency or a screen needs a DECISIONS row approved by the owner in chat first.
- Cut order if time runs out: Skills depth, Hackathons depth, PNG download, LinkedIn button. Never cut: sign-in, seats, attendance, certificates, blocked states.

## 4. Loop: develop, test, update (every task)
1. State the task in 2 lines + files to touch + test IDs. 2. Write or adjust the test first. 3. Implement the smallest change.
4. Run only the affected tests (`npx vitest run <file>`); run `npm run verify` before each commit. Show trimmed output (`| tail -20`).
5. Update docs/PROGRESS.md (one line per task) and DECISIONS.md if a decision was made. 6. Small commit. One milestone = one branch = one PR.
A task is not done until the test exists, passes, and PROGRESS.md is updated.

## 5. Token economy
- T1 Read narrowly: `grep -n`, `sed -n a,bp`, `head`; never cat large files or whole docs. Do not re-read a file you just wrote.
- T2 Batch independent tool calls in one turn. No narration between calls. No recaps of steps.
- T3 Reuse before writing: search the T-Portal code, shared components and the canvas HTML first.
- T4 Summaries: outcome, tests run, open questions. Max 10 lines.
- T5 Use a subagent only for broad searches whose output you would not otherwise need in context.

## 6. Security (kept from T-Portal)
Server-side authorisation on every route and action. Validate every input with one shared Zod schema per entity. No secrets or personal data in code, logs, URLs or commits. Admin passwords: argon2id; two-step verification required for College admin and Super Admin. Soft delete for students; hard delete only by Super Admin purge. CSV export escapes cells starting `= + - @`. Uploads: check extension, MIME and magic bytes, size limit. Never disable a check, lint rule or test to pass the build.

## 7. Data and destructive actions
- New tables live in their own Postgres schema `one`. Never run Prisma migrations against OSF tables (guard test enforces this).
- Never run migrations or seeds against a non-local DATABASE_URL from this session; the owner runs `prod:migrate`.
- No `rm -rf`, `migrate reset`, DROP, TRUNCATE, force-push, `reset --hard`, `--no-verify`. If the hook blocks a command, ask; do not work around it.
- The owner enters all keys and passwords. Never ask for them in chat, never read `.env*`.

## 8. Design
See section 10 and docs/DESIGN-SPEC.md. They are binding and win over this summary.
OSF theme: Space Grotesk, JetBrains Mono, bg #F4F7F9, ink #10222B, green #2F8A36, blue #1593C3, pill buttons. Colours only via `src/styles/tokens.css` (guard test). Every page has loading, empty and error states. Required marks, proper placeholders, no alert/confirm/prompt.

## 9. Definition of done
Test automated and passing with output shown; `npm run verify` clean; PROGRESS.md updated; no TODO without an open question in DECISIONS.md.

## 10. Design fidelity (STRICT, owner order 3 Dec 2026, DC-124)
The canvas boards are the specification. A screen that does not match its board is a defect, not a style choice. docs/DESIGN-SPEC.md holds the measured values and wins over tokens.css and over your taste.
1. Before any UI task: open the board HTML (canvas artifact 94b77583, `project/<n>-*.dc.html`) and read its styles. Copy numbers (padding, margin, gap, font-size, weight, colour, radius, button size) from it. Never estimate from a picture, never use framework defaults, never "tidy" spacing.
2. Layout is copied, not reinterpreted: same order, same columns, same widths, same gaps, same copy, same states. No extra element, no missing element, no renamed label.
3. Use shared components only (Button, Pill, Card, Field, Banner, Table row, Switch, PageTitle, Section). If one is missing, build it once from DESIGN-SPEC section 4, then reuse. No inline one-off styles for spacing, size or colour; values come from tokens.css only.
4. Tokens first: if a value in the board is not a token, add the token in the same commit (tokens.css only), never a literal in a component.
5. A UI task is NOT done until: (a) a Playwright computed-style test for that screen passes: for each element type on the board it asserts font-size, font-weight, colour, padding, margin, gap, border-radius and button height against DESIGN-SPEC; (b) a screenshot of the built page at 1280px is saved to docs/shots/<board>-built.png next to the board render, and you list every difference you can see between them in PROGRESS.md (zero is the target; "looks close" is not acceptable); (c) loading, empty and error states exist.
6. If the board and DESIGN-SPEC disagree, or the board is silent on a value: stop, add TODO(QUESTION) to DECISIONS and ask the owner. Do not choose.
7. Any deviation needs a DECISIONS row approved by the owner first. "Accessibility" and "consistency with another page" are not reasons to deviate unasked; raise them as a question.
8. Report format for UI work (max 10 lines): board number, test file and result, screenshot path, list of differences (or "none").
