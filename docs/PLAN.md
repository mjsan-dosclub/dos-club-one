# PLAN.md: milestones (build in order; stop at each for owner "approved")
Cut order if late: Skills depth, Hackathons depth, PNG download, LinkedIn button. Never cut: sign-in, seats, attendance, certificates, blocked states.
| M | Scope | Exit (tests required) | Target |
|---|---|---|---|
| M0 | Docs, guardrails, repo, keep-alive, schema `one` created | verify green; guard tests green | 2 Dec |
| M1 | Student OAuth sign-in (Google, Microsoft, GitHub), invite-only check, single session, blocked states, first-time registration | tests per scenario ID | 5 Dec beta |
| M2 | Chapters, seats, Super Admin activation, College admin 2FA login, invites | tests | 7 Dec |
| M3 | Student Home, Friday join link, attendance thresholds, certificates | tests | 9 Dec |
| M4 | Events admin screens (exact OSF fields) | tests | 10 Dec testable |
| M5 | Skills (ontology, My record, profile, career plan, internships, nudges) | tests | cut order applies |
| M6 | Hackathons, member library | tests | cut order applies |
| M7 | Bug fixes only; production checklist | UAT | 12-15 Dec; live 1 Jan 2027 |
Routes and tables: each milestone lists them in its first PR description; anything extra needs a DECISIONS row.
Env vars the owner sets: DATABASE_URL, DIRECT_URL, APP_ENCRYPTION_KEY, RECOVERY_PEPPER, APP_ORIGIN, COOKIE_SECURE, CRON_SECRET, Google/Microsoft/GitHub sign-in IDs and secrets, Razorpay, RENEWAL_PAY_URL and RENEWAL_WEBHOOK_SECRET (DC-194), Zoom Server-to-Server, email sender.
