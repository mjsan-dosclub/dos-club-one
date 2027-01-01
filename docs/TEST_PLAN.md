# TEST_PLAN.md: DOS Club Talent Portal, Phase 1

**Single source of test IDs.** A test ID in code (`it('STU-09 …')` / `test('STU-09 …')`) must exist here. Claude Code may **not** add, rename, weaken or delete a test case without PM approval; to propose one, add it under "Proposed" at the bottom.

**Levels:** U = unit (Vitest) · I = integration (Vitest + real test Postgres) · E = end-to-end (Playwright) · M = manual (PM/reviewer, with screenshot evidence)
**Pain points:** P-numbers refer to PRD §4.
**Rule:** a test counts as passing only when its output from the current session is pasted into the milestone summary.

---

## 0. Guardrail tests (GRD): they stop hallucinated values reaching the code. Milestone M0/M1, run in CI on every push.

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| GRD-01 | `node scripts/guard/verify-ontology.mjs` | PASS. Counts 11/51/165/103/103/6/27, sha256 matches FACTS F1 | U |
| GRD-02 | Grep `src/**` (excluding `src/styles/tokens.css`) for `#[0-9a-fA-F]{3,8}\b` and `rgb(` literals | 0 matches. Colours only via tokens | U |
| GRD-03 | Every hex in `tokens.css` is listed in FACTS F3 (or approved in DECISIONS) | Test parses both files; no unknown hex | U |
| GRD-04 | Every test ID used in `tests/**` and `e2e/**` exists in this file, and every non-M ID for completed milestones has a test | Script reports 0 orphans, 0 missing | U |
| GRD-05 | Route inventory: list all `app/**/page.tsx` and `app/api/**/route.ts` | Matches the approved route list in PROJECT_PLAN §7; no Phase 2 routes (`/student/*`, `/profile`, `/signup`, `/register`) | U |
| GRD-06 | `package.json` dependencies vs. the approved list in DECISIONS | No unapproved packages | U |
| GRD-07 | Secret scan (gitleaks or equivalent) on the repo | 0 findings | U |
| GRD-08 | `grep -rn "@ts-ignore\|eslint-disable\|\.skip(\|\.only(\|test.fixme"` in src/tests | 0, or each one listed with a justification in the milestone summary | U |
| GRD-10 | DOS Club One: migrations never create, alter or drop OSF tables | 0 hits | U |
| GRD-11 | DOS Club One: CLAUDE.md, SCOPE, PLAN, DECISIONS, PROGRESS exist; T-Portal rules archived | all present | U |
| GRD-12 | DOS Club One: keep-alive route exists and is scheduled in vercel.json | present | U |
| GRD-13 | DOS Club One: every colour in src/server/email/palette.json exists in src/styles/tokens.css | all found | U |
| GRD-14 | DOS Club One: the pre-push check exists, runs npm run preflight (verify and build) and is switched on by npm install | present and executable | U |
| GRD-15 | DOS Club One: no label element is styled as a button (button heights and alignment stay equal) | 0 hits | U |
| EML-01 | Every email template renders subject, html and text with no leftovers | none | U |
| EML-02 | Names and values in emails are HTML-escaped | no raw markup | U |
| EML-03 | Only https links are accepted in emails | others throw | U |
| EML-04 | Renewal reminders differ by days left; end-date email mentions the 7-day grace | 5 distinct subjects | U |
| EML-05 | Invite email carries the link, 52 weeks, 14-day expiry, and never asks for credentials | present | U |
| EML-06 | Certificate email shows no speaker details | none | U |
| EML-07 | Paid email states no-refund and shows the amount | present | U |
| EML-08 | Email header shows the DOS Club logo image when a logo URL is set, and a text wordmark otherwise | img present / absent | U |

## 1. Authentication & RBAC (AUTH). M2. Pain points P5, P8.

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| AUTH-01 | Valid email+password, first login | Redirect to TOTP enrolment; dashboard not reachable | E |
| AUTH-02 | Enrolment with wrong 6-digit code | Error; enrolment not saved | I |
| AUTH-03 | Enrolment with correct code | 10 recovery codes shown once; 2FA active; codes stored hashed (DB check) | I |
| AUTH-04 | Login with valid TOTP | Access granted; session cookie `HttpOnly`, `Secure`, `SameSite=Lax` or `Strict` | E |
| AUTH-05 | TOTP older than ±1 step | Rejected | U |
| AUTH-06 | Same TOTP code used twice within its window | Second use rejected (replay protection) | I |
| AUTH-07 | 5 wrong attempts | Account locked 15 min (per account + IP); audit entry; lock message reveals no account existence | I |
| AUTH-08 | Login with recovery code | Works once; same code fails the second time | I |
| AUTH-09 | Open `/students` without a session | Redirect to login | E |
| AUTH-10 | Password OK, TOTP step skipped by calling the API directly | 401 on every protected route | I |
| AUTH-11 | Viewer calls bulk-delete API directly | 403 | I |
| AUTH-12 | Idle 30 min / absolute 8 h | Session expires; next request goes to login | I |
| AUTH-13 | Super Admin resets another admin's 2FA | Target must re-enrol; audit entry | I |
| AUTH-14 | `/signup`, `/register` or similar public route | 404 | E |
| AUTH-15 | Unknown email vs. known email + wrong password | Identical error message and similar response time (no user enumeration) | I |
| AUTH-16 | Role matrix: every mutating API × {Super Admin, Admin, Viewer, no session} | Matches PRD §3; generated table test | I |

## 2. Audit log (AUD). M2 onwards. Pain point P7.

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| AUD-01 | Any create/update/delete on student or master | One audit row: actor, action, entity, id, before, after, ip, user_agent, timestamp | I |
| AUD-02 | Attempt to update/delete an audit row via API or ORM helper | No such endpoint; DB role/trigger prevents it | I |
| AUD-03 | Audit `before/after` for a student | PII fields present only in the audit table, never in application logs | I |
| AUD-04 | Admin/Viewer opens the audit log | 403; Super Admin sees it with filters (actor, entity, date) | E |

## 3. Master tables (MST). M3. Pain point P2.

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| MST-01 | Add department "Computer Science" when "computer science" exists | Rejected (case-insensitive unique) | I |
| MST-02 | Delete a department used by students | Blocked; deactivate offered | I |
| MST-03 | Deactivated value | Hidden from new-student dropdowns; still shown on existing records | E |
| MST-04 | Department alias "CSE" | Upload auto-maps "CSE" to that department | I |
| MST-05 | "  Computer   Science " | Stored trimmed with whitespace collapsed; still detected as a duplicate | U |
| MST-06 | Same alias on two departments | Rejected | I |
| MST-07 | Master CSV import, 20 valid rows + 2 duplicates | Preview flags 2; confirm imports 20 | I |
| MST-08 | Master CSV with 1,001 rows | Rejected with limit message | I |
| MST-10 | Viewer tries to create or edit a master | 403 | I |

## 4. Students: CRUD, datatable, bulk actions (STU). M4. Pain points P1, P4, P11, P12, P13.

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| STU-01 | Manual add valid student | Saved; code `DOS-YYYY-NNNNN` generated (YYYY = graduation year, DC-124) | I |
| STU-02 | Manual add with duplicate email or phone | Blocked, with link to the existing record | E |
| STU-03 | Edit and save | Updated; audit shows before/after | I |
| STU-04 | Two admins edit the same student; second saves | Second save blocked with a conflict message and a diff | I |
| STU-05 | Search by partial phone (`98765`) | Matches | I |
| STU-06 | Filter graduation year + department + status combined | Correct server-side count | I |
| STU-07 | Sort by name across pages | Global sort, not per page; Tamil names sort with a stable collation | I |
| STU-08 | Select all on page (25) → bulk status | Exactly 25 updated | E |
| STU-09 | "Select all 812 matching" → bulk status | Exactly 812 updated; reason stored; selection uses the filter applied on the server, not client IDs | I |
| STU-10 | Bulk delete 50 | Soft-deleted, hidden from the list; undo within 10 s restores all 50 | E |
| STU-11 | Bulk delete >10 without typing DELETE | Confirm disabled | E |
| STU-12 | Super Admin restores from Recycle Bin | Record back in the list; audit entry | I |
| STU-13 | Preview drawer | Shows all fields read-only; editing needs an Edit click; Esc closes; focus returns to the row | E |
| STU-14 | Export filtered list | Only permitted columns (D12); cells starting with `= + - @` escaped | I |
| STU-15 | 10,000 students | List API p95 < 800 ms (k6 or autocannon, 100 requests) | I |
| STU-16 | Edit `student_code` via API | Rejected (immutable) | I |
| STU-17 | Page size 25 / 50 / 100 | Correct rows and total; page resets to 1 when a filter changes | E |
| STU-18 | Column show/hide | Persists per admin across logout/login | E |
| STU-19 | Filters and sort reflected in state | Back/forward restores them; **no PII in the URL** (search text not put in the query string; use an opaque id or session state) | E |
| STU-20 | Bulk status where selection includes deleted records (race) | Deleted records skipped; summary shows the counts | I |
| STU-21 | Form: graduation_year outside current−5…+6, DOB age outside 15–40, bad LinkedIn domain | Field-level errors; same messages as upload (shared Zod) | U |
| STU-22 | Dropdowns on the form | Only active master values are listed | E |
| STU-23 | Empty, loading and error states | List with 0 results shows an empty state with a CTA; API 500 shows an error state with retry; skeleton shows while loading | E |
| STU-24 | Unsaved-changes guard on the edit form | Navigating away prompts in-app (no `window.confirm`) | E |

## 5. Bulk upload wizard (UPL). M5. Pain points P1, P2, P3, P6, P9, P10, P14, P15.

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| UPL-01 | Template file with 3 valid rows | 3 imported | E |
| UPL-02 | Wrong or missing header | Rejected before preview, listing the expected headers | I |
| UPL-03 | Same email twice in one file | Both flagged duplicate-in-file | I |
| UPL-04 | Email already in DB | Flagged; choice skip / update | I |
| UPL-05 | Phone `9.18E+11`, `09876543210`, `+91 98765-43210` | Valid ones normalised to `+919876543210`; scientific notation that lost digits → row error (ambiguous) | U |
| UPL-06 | Excel serial date `38426` in DOB (and serial `45123`) | `38426` → 2005-03-15, accepted. `45123` → 2023-07-16, parsed correctly but the row is rejected by the age 15–40 rule | U |
| UPL-07 | Unknown department "Comp Sci" | Mapping step shown; unmapped → row error | E |
| UPL-08 | Tamil name "அருண் குமார்" (CSV UTF-8 with BOM, CSV without BOM, XLSX) | Stored and displayed correctly in all three | I |
| UPL-09 | 10,001 rows | Rejected with limit message | I |
| UPL-10 | `.exe` renamed `.xlsx` | Rejected (MIME + magic-byte check) | I |
| UPL-11 | Cell `=HYPERLINK(...)` | Stored as plain text, never evaluated | I |
| UPL-12 | Mixed file: 90 valid, 10 errors | 90 imported; error CSV lists 10 with row numbers and reasons | I |
| UPL-13 | DB failure mid-import | Batch rolled back; no partial batch; job marked failed | I |
| UPL-14 | Leading/trailing spaces, uppercase email | Trimmed, lowercased | U |
| UPL-15 | Empty rows at the end of the sheet | Ignored; not counted as errors | U |
| UPL-16 | 5,000-row file | Validation < 30 s; progress shown; UI responsive | I |
| UPL-17 | Leave the wizard at the preview step and come back | Job resumes at preview (P15). Upload page closed by DC-217; kept for the API wizard. | M |
| UPL-18 | XLSX with multiple sheets / merged cells | First sheet only (or sheet picker); merged cells produce a clear row error | I |
| UPL-19 | Upload into a chosen chapter (DC-141) | An upload needs an existing, active chapter; every student lands in it; a file with the old institution column is refused | I |

## 6. Ontology (ONT). M6.

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| ONT-01 | Run seed | DB counts exactly 11 / **51** / 165 / 103 / 103 / 6 / 27 | I |
| ONT-02 | Re-run seed | Idempotent; no duplicates | I |
| ONT-03 | Role "Enterprise Architect" | Shows 5 skills (STPL, ARCH, ITSP, GOVN, EMRG at L4) and the L4→L5 roadmap | E |
| ONT-04 | Role search "agentic" | Returns exactly "Agentic AI Engineer" (F1.10) | E |
| ONT-05 | Every role skill code exists in the skills table | FK integrity passes | I |
| ONT-06 | Category drill-down | Each of the 11 categories shows its subcategories; the sum across categories = 51 | E |
| ONT-08 | Ontology write access (updated by ONT-EDIT) | Viewer gets 403 on every ontology mutation; every mutating ontology handler uses the Admin/Super Admin guard | I |
| ONT-09 | Source field (D11) | `source` stored for all 165 skills; no source/licence text rendered on ontology pages | E |

| ONT-10 | Add skill with new code + subcategory | Created; appears in category tree; audit `ontology.skill_create` | I |
| ONT-11 | Add skill with duplicate or malformed code (`ARCH`, `ab`, `TOO-LONG1`) | Rejected 409 / 400 | I |
| ONT-12 | Retire a skill used by active roles | Blocked with the list of roles; with "remove from roles" it retires and unlinks; retired skill hidden from explorer and pickers; restore brings it back | I |
| ONT-13 | Re-run the seed after admin edits | Edits and added skills are kept; nothing duplicated | I |
| ONT-14 | Edit a role's required skills | Replaced set saved; retired/unknown codes and levels outside 1–6 rejected | I |
| ONT-15 | Delete a skill | Allowed only when never linked to a role; otherwise 409 suggesting retire | I |
| ONT-16 | Retire a role | Hidden from Role Explorer and the student target-role picker; students already linked keep it | I |
| ONT-17 | Admin manages the ontology in the UI | Add skill → it appears in Categories; retire → disappears; change log shows both | E |

## 6b. Guides (HELP). HELP-1.

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| HELP-01 | Open `/how-it-works` without signing in | Student guide renders; no personal data; links to sign-in for admins | E |
| HELP-02 | Open `/help` as Admin and as Viewer | Role-aware admin guide; Viewer sees read-only tasks only | E |

## 6c. Student access, Phase 2 (STA). PH2-5..7 (no email service).

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| STA-09 | One student session vs admin APIs, and admin session vs student APIs | Student session gets 401 on admin APIs; admin session gets 401 on student APIs | I |

## 6d. Profile & skills (PRF). PRF-1, PRF-2.

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| PRF-01 | Gap maths | Verified level wins over self; missing = L0; ready = all met; nearly = ≥ 80 %; developing otherwise | U |
| PRF-02 | Student sets target role | Active roles only; retired/unknown rejected; audited | I |
| PRF-03 | Student self-ratings | 0–6 saved; level 7, unknown or retired skill rejected; verified level untouched | I |
| PRF-04 | Admin verifies levels | Verified level saved and wins in the gap; can be cleared; Viewer 403; student session can't call it (401) | I |
| PRF-05 | Projects | Add/edit/delete own; max 10; another student's project → 404; links must be http(s); skills must be active | I |
| PRF-06 | Links | LinkedIn/GitHub must be on their domain; portfolio any https link; blank clears | I |
| PRF-07 | Completeness % (updated by PRF-3) | 12 sections with weights summing to 100; partial credit per rules in `src/lib/completeness.ts`; empty profile = 0 %, full = 100 % | U |
| PRF-08 | Browser: student chooses role, rates skills, adds a project; admin verifies; student sees ✓ verified | Works end to end. Retired: the chapter attendance page went with the 27-Day Program (DC-083), so there is no browser test | M |
| PRF-09 | Personal details | Gender/DOB/city/state/hometown/languages saved; implausible DOB rejected; name/email/mobile not editable by the student | I |
| PRF-10 | Education | Class 10 / 12 / UG entries; score above the grading maximum rejected; end year before start rejected; Pass/Fail needs no score | I |
| PRF-11 | Internships, certifications, accomplishments | Saved with dates; end before start / expiry before issue rejected; links must be http(s); skills must be active | I |
| PRF-12 | Technical skills/tools | Duplicate tool name (case-insensitive) → 409; per-section limits enforced; another student's item → 404 | I |
| PRF-13 | Career preferences | ≤ 3 active roles, ≤ 5 locations, job types, work modes, CTC (LPA), available-from, relocate | I |
| PRF-14 | Resume | PDF only (file signature), ≤ 2 MB; replace and remove; student can download own; admin download audited; downloads are attachments | I |
| PRF-15 | Completeness moves with each section | Each section's score and the overall % rise as sections are filled; admin view and insights show the same % | I |
| PRF-16 | Browser: student fills personal, education, certification and preferences; section % chips and overall % update; admin sees the full profile | Works end to end | E |

| PRF-17 | Key skills section = technical skills/tools only | 0 → 0 %, 1–2 → 30 %, 3–4 → 60 %, 5+ → 100 %; target role and gap no longer affect completeness (CP-1) | U |
| CP-01 | Browser: Career plan page | Student picks a target role and rates gap skills on /student/career-plan; the profile page has no target-role picker | E |

## 6g. International internships (INT). INT-1..3.

| ID | Scenario | Expected | Level |
|---|---|---|---|
| INT-01 | Create program | Code INT-YYYY-NNN; company, title, description (20+), country, work mode, resources ≥ 1, duration days/weeks (≤ 2 years) validated; Ongoing needs a start date; Viewer can read but not create/edit (403); audited | I |
| INT-02 | Assign within seat limit | Can't assign more students than resources; re-assigning is idempotent; withdraw frees a seat; resources can't drop below assigned; cancelled/completed programs can't take students; Viewer 403; audited | I |
| INT-03 | Student visibility | Student sees only own assigned programs that aren't Draft/Cancelled; withdrawn programs disappear; another student's assignment → 404; no session → 401 | I |
| INT-04 | Weekly report file types | PDF, Word, Excel, PowerPoint, CSV, TXT, RTF, OpenDocument accepted only when content matches the extension; .zip, a zip or xlsx renamed to .docx, an executable renamed to .pdf/.txt, empty and > 4 MB rejected; future weeks and weeks beyond the program rejected; resubmission replaces; late flag set after the due date | I |
| INT-05 | Review & attendance | Needs revision requires a note and stops counting as attendance; resubmission clears the review; accepted reports are locked (409); Viewer can't review; list shows % reports in and pending reviews | I |
| INT-06 | Downloads | Student downloads only own reports (others → 404); admin/viewer downloads are audited; always attachment + sandbox CSP + nosniff | I |
| INT-07 | Week maths | Weeks = ceil(days ÷ 7); due = start + 7 × week; end date | U |
| INT-08 | Attendance % | (submitted + accepted) ÷ weeks due (early submissions count); revision/missing don't; no start date → no % | U |
| INT-09 | Browser: admin creates a program, assigns a student; student uploads a weekly report; admin accepts it | Works end to end; attendance shows 100 % | E |
| INT-11 | Mentor on a program (DC-177) | Creating a program without a mentor name is refused with a field error; the saved name is shown to the student on Internships | I |
| INT-12 | Current internship week (board 47) | currentWeek is 0 before the start or with no start date, counts 7-day weeks on the India date, never passes the last week | U |
| INT-10 | Assign picker without partner priority (DC-141) | Assign picker lists students by name with their chapter, no partner flag or filter; any student can be assigned; the roster shows the chapter | I |

## 6e. Attendance (ATT). ATT-1.

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| ATT-04 | Browser: mark all present, mark one absent, save; overview shows counts; student home shows attended / held | Works end to end. Retired: the chapter attendance page went with the 27-Day Program (DC-083), so no browser test remains | M |

## 6f. Insights (INS). INS-1.

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| INS-01 | Adoption counts | Match SQL; deleted students excluded; institution filter applies | I |
| INS-02 | Readiness + ready list | Ready / nearly / developing / no role classified correctly; list holds only ready + nearly; role filter works | I |
| INS-03 | Skill gaps + heatmap | Skills ranked by students not meeting the requirement; heatmap share = met ÷ counted pairs | I |
| INS-05 | Ready-list export | Needs export permission (Viewer without flag 403); CSV-injection safe; audited | I |
| INS-06 | Browser: insights page with a batch filter; axe clean | Renders all sections | E |
| INS-07 | Profile completeness in insights | Average and per-section % match the students' own profile %; completeness bands add up to the cohort | I |

## 7. Dashboard (DSH). M4.

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| DSH-01 | Seeded fixture of known counts | Totals by status and institution match a SQL count | I |
| DSH-02 | Viewer opens the dashboard | Sees counts; no PII rows | E |

## 8. UI, UX & accessibility (UI). M1, re-run at M7.

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| UI-01 | Keyboard only: login → bulk status update | Fully possible; visible focus throughout | E |
| UI-02 | axe on every page | 0 serious/critical violations | E |
| UI-03 | `prefers-reduced-motion` | Background blobs static | E |
| UI-04 | Browser without `backdrop-filter` (forced via `@supports` override) | Solid fallback, readable | E |
| UI-05 | Visual review vs. tokens at 1280 / 1440 / 768 px | Matches spec; screenshots attached | M |
| UI-06 | Tamil text in table, drawer and form | No tofu boxes or clipping | M |
| UI-07 | Text contrast on glass cards over the brightest blob position | ≥ 4.5:1 for body, ≥ 3:1 for large text/UI (computed in test) | E |
| UX-01 | Safari (WebKit): form fields | Dropdowns, text, date, number and file fields share height, padding and border with Chrome; month fields are month + year dropdowns (desktop Safari has no month picker) | E |
| UX-02 | Browser: skill picker | Student types "python" in *Skills used*, sees "Programming/software development" with "matches python", picks it, sees the name (not a code) as a chip; works from the keyboard | E |
| UX-03 | Skill search: everyday words | Tool and topic words (python, figma, power bi, ethical hacking) find the right framework skills and say which word matched | U |
| UX-04 | Skill search: ranking | Name matches rank above keyword-only matches; already-chosen skills are excluded; empty search shows popular fresher skills | U |
| UX-05 | Keyword map grounded | Every code in the keyword map and starter list is an active ontology skill | I |
| UX-06 | Role search: job words | "tester" finds QA / SDET Engineer, "designer" UX Designer, "developer" Software and Mobile Engineer (says which word matched); entry-level roles rank above leadership; empty search shows entry-level roles only | U |
| UX-07 | Role word map grounded | Every role name in the job-word map is an active ontology role | I |
| UX-08 | Browser: role picker | Career preferences: student searches "tester", sees "Entry-level friendly", picks it, adds a second role with Enter; Career plan target role uses the same search | E |
| UX-09 | Searchable dropdowns (admin) | Lists with more than 15 options or that grow with use (masters, roles, admins) open a compact search + one-line list; every typed word must match; arrows/Enter pick, Escape and outside click close without changing the value, focus returns to the field; short fixed lists stay native. Chrome and Safari | E |

## 9. Security & privacy (SEC). M7, plus continuously.

| ID | Scenario | Expected | Lvl |
|---|---|---|---|
| SEC-01 | XSS payload `<script>` / `"><img onerror>` in name | Rendered as text everywhere (table, drawer, export, audit view) | E |
| SEC-02 | SQL-like input in search | No error, no injection | I |
| SEC-03 | PII in server logs (run the E2E suite, then grep the logs for fixture emails/phones/names) | None | I |
| SEC-04 | Secret scan | None | U |
| SEC-05 | IDOR: fetch `/api/students/{id}` of a deleted record as Viewer | 404/403 | I |
| SEC-06 | CSRF: mutating request without a valid token/origin | Rejected | I |
| SEC-07 | Security headers | CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'` present | I |
| SEC-08 | Error responses | No stack traces, SQL or PII in production error bodies | I |
| SEC-09 | Rate limit on login and upload endpoints | Enforced; returns 429 | I |
| SEC-10 | `npm audit --omit=dev` | 0 high/critical (or each one documented with a mitigation) | U |
| SEC-11 | Supabase Data API lockdown (DEP-1) | Every `public` table has Row Level Security enabled with no policies, so the anon/authenticated API roles can read nothing; new migrations must enable it too | I |
| SEC-12 | Database TLS (DEP-1) | With `DATABASE_CA_CERT` the server certificate is verified (`rejectUnauthorized`), PEM or base64 accepted, `sslmode` in the URL can't weaken it; pool stays small on Vercel | U |

---

## Coverage: pain point → tests

| Pain point | Tests |
|---|---|
| P1 duplicates | UPL-03, UPL-04, STU-02 |
| P2 inconsistent text | MST-01, MST-04, MST-05, UPL-07 |
| P3 messy Excel | UPL-05, UPL-06, UPL-14, UPL-15, UPL-18 |
| P4 accidental bulk delete | STU-10, STU-11, STU-12 |
| P5 lost authenticator | AUTH-08, AUTH-13 |
| P6 big uploads | UPL-09, UPL-16 |
| P7 accountability | AUD-01..04, STU-03 |
| P8 PII exposure | AUTH-16, SEC-03, SEC-05, SEC-08, STU-19 |
| P9 Unicode | UPL-08, UI-06, STU-07 |
| P10 CSV injection | UPL-11, STU-14 |
| P11 slow table | STU-15, STU-06, STU-07 |
| P12 select-all ambiguity | STU-08, STU-09 |
| P13 status reason | STU-09 |
| P14 unclear errors | UPL-02, UPL-12 |
| P15 lost work | UPL-17, STU-24 |
| P16 ontology ownership | ONT-09 |

## Test data rules
- Fixtures live in `tests/fixtures/`. All fake people use `@example.test` emails and `+9190000xxxxx` phones. Never use real member data in tests.
- Ontology tests read only `reference/Skills_Ontology_Dashboard_1.html`. No hand-typed ontology data.
- The integration DB is a disposable local/CI Postgres. Tests never point at a shared DB.

## Proposed (Claude Code adds here; PM approves)
| ID | Scenario | Expected | Why |
|---|---|---|---|
| COM01 | Student tips list | Only published tips, tip of the week first, then newest; drafts and future dates hidden | I |
| COM02 | Student hall of fame | Latest session's awards that are published and have consent, in award order | I |
| COM03 | Nothing published | Empty lists, no error | I |
| SPF-01 | Sign-in speakers | Only starred, shown speakers; pictures first; OSF, storage and https pictures resolve; no private fields | I |
| SPF-04 | Sign-in speakers | Picture from the OSF list when no usable stored address; unreadable list still tries the OSF picture; none on OSF = initials | I |
| SPF-03 | Sign-in speakers | Random order on each visit, limit kept | I |
| SPP-01 | Speaker picture address | https as is, OSF and storage paths joined to their host, anything else none | U |
| SPF-02 | No starred speakers | Empty list; the page shows no floating cards | I |
| CHR-01 | Remind me by email | Saved only before the chapter starts, once per student, nothing for unknown emails | I |
| CHR-02 | Start-day email | Sent once, only after the chapter has started | I |
| CHR-03 | Deactivated student | No reminder saved | I |
| GRC-01 | Grace period card | Days left and last day come from the chapter end | I |
| GRC-02 | No grace card | Not while active, after the grace, suspended or common chapter | I |
| ANN-01 | Announcement audience | Only registered, active students who target the role; nudge title, message and link | I |
| ANN-02 | Delivery | Twice never sends twice; push off marks pushed, push on leaves it for the push | I |
| ANN-03 | Schedule | Waits for its date; the daily run sends it once | I |
| ANN-04 | Rules | Super Admin only; message length, type, past date, unknown role refused | I |
| ANN-05 | My record banner | Shows only when ticked; gone once dismissed | I |
| FAV-01 | Sidebar favourites | Pin and unpin per admin, in pin order | I |
| FAV-02 | Favourites rules | Only real menu entries; Super Admin only | I |
| FAV-03 | Removed entry | An entry no longer in the menu is not listed | I |
| DGL-01 | Degree and department links | Save replaces the links, none ticked clears them, audited | I |
| DGL-02 | Links rules | Super Admin only; unknown degree or department refused | I |

| SGN-01 | Sign-in totals | College chapters and registered active students in chapters; hidden below 500 | I |
| SGN-02 | Sign-in totals | Shown from 500 students | I |
| HK-01 | Hackathon review queue | Manual event waits in review, approving publishes it, audited | I |
| HK-02 | Hide / back to review | Hide, send back, save corrections keeps state | I |
| HK-03 | Hackathon form rules | https URL, dates, prize only when announced, one event per URL, Super Admin only | I |
| HK-04 | Bulk upload | Good rows to review, repeats skipped, bad rows listed, bad file saves nothing | I |
| HK-05 | Hackathons overview | Counts approved events only | I |
| LIB-01 | Library upload | CSV stored with rows, matched members, consent, audit; original downloads intact | I |
| LIB-02 | Library consent | No tick means stored and not used | I |
| LIB-03 | Library file checks | Extension, MIME, magic bytes, size and empty file refused | I |
| LIB-04 | Library access | Super Admin only; bad type or chapter refused | I |
| LIB-05 | Library uses | Launch defaults, switch sticks, unknown use refused | I |
| LIB-06 | Library remove | File and its bytes deleted | I |
| HK3-01 | Interest lists | Confirmed lists seeded (8, 9, 3, 1) | I |
| HK3-02 | Zing profile | Matching needs three links; links and contribution validated | I |
| HK3-03 | Aha picks | Ranked by interests, reasons on every card, unreviewed and ended hidden | I |
| HK3-04 | Saved and alerts | Save, unsave, alert switch | I |
| HK3-05 | Team match | Off unless consented, masked, token only, no repeat ask | I |
| HK3-06 | Connect | Accept shares name, college, links, never phone or email | I |
| HK3-07 | Request limits | 3 open, 5 a day, only the receiver decides | I |
| HK3-08 | Expiry and Not now | 7-day expiry, no re-ask for the event | I |
| HK3-09 | Block | Mutual invisibility | I |
| HK3-10 | Reports | Report blocks, Super Admin decides with note and audit | I |
| HK3-11 | Interest master | Add, rename, hide keeps followers, merge, scraper tags | I |
| NTF-01 | Notifications access | Only a Super Admin; nobody sees another admin's rows | I |
| NTF-02 | Notifications paging | 20 per page by cursor; tabs and filters over the whole set | I |
| NTF-03 | Notifications read | Open marks read; Needs action stays until the task is done | I |
| NTF-04 | Notifications delete | Single and Delete all read audited; unread and Needs action kept | I |
| NTF-05 | Notifications retention | Daily job removes only old read items per setting, audited | I |
| NTF-06 | Notifications push | Pushed unless switched off; no details in text; no repeat for a task | I |
| HK3-12 | Report queue filters | Status, reason and hackathon filter on the server; College admin gets 403 | I |
| HK3-13 | Report decision note | Remove, Warn and Dismiss all need a note; Warn keeps the member in matching | I |
| SEC-13 | Bare domain | `/` with no admin session opens the student sign-in (or /home when signed in as a member); admin sign-ins are only reached by their own URLs | I |
| HK-14 | Bulk check and result | Check reads every row as Ready, Needs fix or Skipped and saves nothing; import reports every row; College admin gets 403; 501 rows gives the row count | I |
| HK-15 | Uploaded hackathon banner | A base64 banner is accepted, SVG refused, kept on re-save, served by the banner route only when approved | I |
| BNR01 | Banner download | Fetched once on approval, shrunk to a 1000x563 WebP under 200 KB | I |
| BNR02 | Banner download safety | http, private/local addresses, redirects into them, non-pictures, oversize and errors are all refused | I |
| BNR03 | Banner failure | A bad banner link never blocks approval; the link stays | I |
| MST-12 | Statuses bulk import | Student statuses have no import or template (404); institutions, degrees and departments do | I |
| MST-11 | Masters overview | Each of the three master cards shows its total and how many are in use | I |
| PSP-01 | Passport ID | DOSCLUB-PASS-XXXX-XXXX, no 0/O/1/I/L, 5,000 made with no clash | U |
| PSP-02 | Passport file name and check address | DOS-Club-Passport-<ID>.pdf; osf.descienceosclub.com/verify/passport/<ID> | U |
| PSP-03 | Passport contact choices | Two yes/no switches only; sections cannot be hidden | U |
| PSP-04 | Speaker line | Name and designation, never the company | U |
| PSP-05 | One ID per student | Made once, kept, never shared or reused | I |
| PSP-06 | 40-minute sessions only | 40:00 shown; 39:59, partial, pending and missing records show nothing, never Absent | I |
| PSP-07 | Contact switches | Email and mobile off until switched on; LinkedIn and GitHub always shown | I |
| PSP-08 | Required LinkedIn and GitHub | Missing ones keep the checklist open with Add now links and the PDF locked | I |
| PSP-09 | PDF gate | Locked until Education, Key skills, LinkedIn, GitHub and one certificate; then downloads with ID, file name and issue date | I |
| PSP-10 | Public check | Only status, ID and issue date; no name or email; unknown or malformed ID is 404 | I |
| PSP-11 | Expired and deactivated | Read live each time; PDF refused for both | I |
| PSP-12 | Check rate limit | 30 lookups a minute per address, then limited | I |
| PSP-13 | PDF content | No Discord, no matching or reports, no minutes or marks; speaker by name and designation | I |
| PSP-14 | Public check reads expiresOn | A student not kept at their college's renewal (expiresOn passed) shows Expired on the public check; before that day Active | I |
| OSC-01 | Passport check JSON | Exactly status, passportId, issuedAt; no-store; malformed and unknown IDs give the same Not found | I |
| OSC-02 | Certificate check JSON | Exact fields for valid and revoked; no minutes or account data; unknown is 404 | I |
| OSC-03 | Malformed ID | Not found with no database write and no limit used | I |
| OSC-04 | Per-visitor limit | 30 a minute, 429 with Retry-After 60, another visitor unaffected | I |
| OSC-05 | OSF key and visitor address | Right key: the visitor address is counted, not OSF's server | I |
| OSC-06 | Wrong or missing key | Visitor address ignored; counted on the caller's own address | I |
| OSC-07 | Five misses | Keyed visitor blocked 15 minutes after 5 misses | I |
| OSC-08 | Global ceiling | 600 a minute per endpoint, separate for each endpoint | I |
| DSN-01 | Design tokens | Colour tokens equal DESIGN-SPEC | U |
| DSN-02 | Button | Mono 12.5px, weight 500, .02em, pill, 20px padding; disabled is flat | U |
| DSN-03 | Card | Radius 18px, padding 22px, board shadow | U |
| DSN-04 | Pill | Mono 11px, .03em, 4px 10px | U |
| DSN-05 | Banner | Radius 14px, 12px 14px, 22px icon, 20% line | U |
| DSN-06 | Page | Main 28px 40px, h1 28 (32 on Events, Certificates, Notifications, Passport) and 28 (admin), gaps 10 and 18 | U |
| DSN-07 | Header | 12px 40px, logo 30px, nav pills 8px 14px | U |
| DSN-08 | Eyebrow label | Mono 11px, .1em, uppercase | U |
| DSP-01 | Passport design check | Computed styles of the built Passport at 1280px equal board 86 and DESIGN-SPEC; screenshot docs/shots/86-built.png | E |
| DSH-01 | Hackathons admin design | Computed styles of the built Super Admin Hackathons overview and list equal boards 60 and 61 at 1280px | E |
| HKR-01 | Hackathons save destination | Approve and Save corrections in the review queue stay in Scraped and manual review; hide, send back and add go where they did | U |
| HKD-01 | Bulk hackathon cleanup script | Without --yes it counts only; with --yes it deletes every Bulk event with rewards and keeps manual ones; safe to repeat | I |
| DSH-02 | Hackathons forms design | Computed styles of the built add, review, library and templates pages equal boards 62, 61b, 63 and 63b at 1280px | E |
| DSH-03 | Hackathons reports and interests design | Computed styles of the built Member reports and Interest master pages equal boards 75 and 76 at 1280px | E |
| DSNO-01 | Student Notifications design | Computed styles of the built student Notifications page equal board 13 at 1280px | E |
| DSS-01 | Aha picks design | Computed styles of the built Find your zing page equal board 69 at 1280px; screenshot docs/shots/69-built.png | E |
| DSS-02 | Find your team and Connect safely design | Computed styles equal boards 72 and 73 at 1280px; screenshots docs/shots/72-built.png, 73-built.png | E |
| DSS-03 | Saved and alerts design | Computed styles equal board 74 at 1280px; screenshot docs/shots/74-built.png | E |
| DSS-04 | Zing profile design | Computed styles equal board 70 at 1280px; screenshot docs/shots/70-built.png | E |
| DSS-05 | Hackathon plan design | Computed styles equal board 71 at 1280px; screenshot docs/shots/71-built.png | E |
| DSS-06 | Events, Certificates and Tips titles | h1 and subtitle styles equal boards 09, 11 and 12 at 1280px; screenshots docs/shots/09, 11, 12-built.png. Board 10 (event detail) is not covered: it needs an event, registration and recap in the OSF tables | E |
| DSNA-01 | Super Admin notifications design | Computed styles of the built bell panel and the Notifications page equal boards 78 and 77 at 1280px | E |
| DSM-01 | Masters design | Computed styles of the built Masters list and Degree links pages equal boards 82 and 83 at 1280px | E |
| DSM-02 | Masters import dialog design | Computed styles of the built import dialog (card 760px / radius 24 / padding 28 30, title, sub, buttons, summary, preview table with valid, duplicate and error rows, Cancel and Preview or Import) equal board 84 at 1280px; the duplicate row says Already exists. Not merged. | E |
| DSBK-01 | Bulk upload design, step 1 | Computed styles of the built Bulk upload Choose file page and its wrong-file card equal board 79 at 1280px | E |
| DSBK-02 | Bulk upload design, steps 2 and 3 | Computed styles of the built Bulk upload Check rows and Result pages equal boards 80 and 81 at 1280px | E |
| MST-13 | No Institutions master | Masters lists only Degrees, Departments and Statuses; an institutions master or import is refused | I |
| STC-01 | Student chapter column | A student can be saved with a chapter and no institution; a missing chapter is refused; an institution-only student still saves until the contract step | I |

## College admin pages (boards 89 to 93, DC-150, DC-151)

| ID | Case | Expected | Lvl |
|---|---|---|---|
| CST-01 | Students list scope | Only the admin's own chapter, status counts, search and status filter | I |
| CST-02 | Load 20 more | 20 rows first, then the window widens | I |
| CST-03 | Attendance rules | Present from 30 min, Partial 10 to 29; no report means Pending, never Absent | I |
| CST-04 | Other-chapter ids | Panel, deactivate, reactivate and export refuse a student of another chapter; nothing changes | I |
| CST-05 | Deactivate | One student: simple confirm. More than 5: exact typed words, audit row for Super Admin | I |
| CST-06 | Reactivate | Same term, free seat needed, term dates do not move | I |
| CST-07 | Students CSV | Own chapter only, emails included, formula cells escaped, logged and watermarked | I |
| CST-08 | Privacy | No phone in the panel; only the chapter's own admin reads it; Super Admin is refused | I |
| DSC-01 | Students list design | Computed styles of the built Students page equal board 89 at 1280px, plus the bulk bar of board 90; screenshot docs/shots/89-built.png | E |
| DSC-02 | Student panel and confirmations design | Computed styles of the panel, the one-student confirm and the typed confirmation equal board 90 at 1280px; the button stays off until the words match; screenshot docs/shots/90-built.png | E |
| CSN-01 | Sessions list | Present, Partial, Absent, Pending per session for the admin's own students only; Upcoming has no counts; report not in means all Pending | I |
| CSN-02 | Report pending | Every student shows Pending, nobody Absent, even with partial data | I |
| CSN-03 | Session detail rows | Status, time in session, certificate, search and status filter; other-chapter students never appear | I |
| CSN-04 | Refusals | Upcoming session, a session before the chapter start, an unknown id and Super Admin are refused | I |
| CSN-05 | Session CSVs | Own students only, emails included, formula cells escaped, logged and watermarked | I |
| DSC-03 | Sessions list design | Computed styles of the built Sessions page equal board 91 at 1280px; Upcoming and Report pending rows; screenshot docs/shots/91-built.png | E |
| DSC-04 | Session detail design | Computed styles equal board 92 at 1280px; the Waiting for the Zoom report card; an upcoming session is not found; screenshot docs/shots/92-built.png | E |
| CSO-01 | Overview numbers | Seats used and free, pending invites, flags, chapter week and last three sessions, from the admin's own chapter only | I |
| CSO-02 | Average attendance | Mean Present share of the last 4 held sessions; sessions without a report are not counted | I |
| CSO-03 | Average edge cases | No held sessions or no students gives no percentage | I |
| CSO-04 | Reports CSV | Past sessions only, own students only, logged and watermarked | I |
| DSC-05 | Overview design | Computed styles of the built Overview equal board 19 at 1280px; screenshot docs/shots/19-built.png | E |
| DSC-06 | Reports design | Computed styles of the built Reports page equal board 21 at 1280px; screenshot docs/shots/21-built.png | E |
| CBN-01 | Banner at 30 days | No banner before 30 days; blue info from 30 to 8 days with the board's copy; dismissible | U |
| CBN-02 | Banner at 7 days and the last days | Amber from 7 days, dismissible; at 1 day and on the end date it cannot be dismissed | U |
| CBN-03 | Banner after the end | Red, cannot be dismissed, shows the student line | U |
| DSC-07 | Chapter end banner design and dismiss | Computed styles equal board 93 at 1280px for the four banners; Dismiss for today hides it for the rest of the day; the last day and ended banners have no Dismiss; screenshot docs/shots/93-built.png | E |
| CIM-01 | Check saves nothing | The check reads every row, says Ready or Needs fix ("Email is not valid") with the line number, and adds no student or invite | I |
| CIM-02 | Already registered | A student active or invited in any chapter is "Already registered"; a removed student is free again | I |
| CIM-03 | Free seats | Ready rows beyond the free seats show "No free seat, not imported"; only the free seats are added | I |
| CIM-04 | File rules | Not .csv, wrong type or a binary file renamed, over 200 KB, and a missing name or email column are each refused with the board's wording | I |
| CIM-05 | Invite emails | Each new student gets the invite email; one whose email cannot be sent is still added and counted under Copy invite link; there is no daily limit | I |
| CIM-07 | Own chapter only | The import reads and changes only the admin's chapter; Super Admin is refused | I |
| SES-01 | Send through SES SMTP | ap-south-1 host, port 587 with STARTTLS, login, from, to, subject, html, text; returns the SES message id | U |
| SES-02 | Host, port, configuration set | Settable from the environment; the configuration set is sent as the SES header | U |
| SES-03 | Not configured | A missing login or from address sends nothing and says not configured | U |
| SES-04 | Failure classes | 454 throttled, 5xx rejected, no reply unavailable; accepted without an id is not "sent" | U |
| SES-05 | No secrets in results | An error result never holds the login, password or recipient | U |
| SES-06 | Header injection | Line breaks or a bad address are refused before sending | U |
| SES-07 | Suppressed address | An address that bounced for good or complained is not sent to | U |
| SNB-01 | SNS signature | Versions 1 and 2 verify; a changed message or wrong key fails | I |
| SNB-02 | Refusals | Unset topic 503, other topic 403, bad signature or a certificate not on amazonaws.com 401; nothing saved | I |
| SNB-03 | Permanent bounce | Invite marked Bounced, address suppressed, audit once; repeating changes nothing more | I |
| SNB-04 | Temporary bounce | Invite marked Bounced; address not suppressed | I |
| SNB-05 | Complaint and undetermined | Both suppress the address | I |
| SNB-06 | Never sent again | After a permanent bounce the sender refuses that address (any letter case); other addresses still send | I |
| SNB-07 | Subscription and other notices | The confirmation is followed only to an SNS address; delivery and unknown notices are acknowledged | I |
| SUP-01 | Blocked list | Newest first, counts by reason, search and reason filter, Load 20 more | I |
| SUP-02 | Super Admin only | Admin, Viewer and College admin are refused for both list and remove | I |
| SUP-03 | Remove an address | Email can go to it again, the removal is logged, a second remove says it is gone | I |
| SUP-04 | Delivery test send | The fixed message goes to the receiver and is recorded Sent; a bad address is refused; a failed send shows a plain reason | I |
| SUP-05 | Delivery test status | A Delivery notice makes it Delivered; a bounce or complaint makes it Bounced or Complaint | I |
| SUP-06 | Delivery test limits | Super Admin only; at most 10 an hour | I |
| SUP-07 | Delete a test record | Super Admin only; one record, with confirmation; logged (`email.test.delete`); unknown is 404; the blocked list is not touched. | I |
| REN-32 | Renewal email to the college admin | Recorded renewal emails the admin and the extra address: plain notice when students fit, choose-students notice (with Subscription link and student count) when seats are fewer; failed send does not undo the renewal; no address, no email. | I |
| REN-33 | Payment failed email | A renewal reported not paid emails the student once with a link to /renew; paid or cancelled sends nothing; a failed send keeps the NOT_PAID result. | I |
| REN-34 | ID card retention | The daily job deletes the card bytes once the membership and its 7 days of grace are over; the claim row and decision stay; in term, in grace or not started it is kept; safe to repeat. | I |
| REN-35 | ID card kept across a renewal | A paid renewal moves the last day on, so the card is kept until the new term ends. | I |
| CRI30 | Certificate issued email | Each student issued a certificate is emailed once (link to Certificates, verify address); a repeat issue sends nothing; a failed send does not stop the issue. | I |
| CRI31 | Certificate email guard | Test event, or off the live site, emails only addresses on the test list. | I |
| JOIN-01 | Joining webhook guards | No secret 503; bad or missing signature 401; bad body 400; nothing created, nothing sent. | I |
| JOIN-02 | Joining creates the member | Invited member without chapter, one PAID membership, 14 day invitation, one welcome email with claim link and receipt number; the same payment again changes nothing. | I |
| JOIN-03 | Joining: email taken | An email that already belongs to a member (any spelling) gets 409; nothing created or sent. | I |
| JOIN-04 | Joining: amount | A different amount is accepted and flagged in the audit log without personal data; passed out gets the passed out tier. | I |
| JOIN-05 | Joining: email failure and guard | A failed send does not undo the joining; off the live site only test list addresses are emailed. | I |
| JOIN-06 | Joining stores the year and tier | The year and tier OSF sent are stored; a different amount for that tier is flagged; a year outside the window or a bad tier is 400; without tier the amount guess still works. | I |
| JOIN-07 | Year is final at first sign-in | The form cannot change a year already on the member; a member with no year still chooses it; only a Super Admin changes it, with a reason, logged. | I |
| OSP-06 | Quote checks status against the year | Passed out with a later year or a study year with an earlier year is 422 with a message; matching or no status prices as before. | I |
| BIL-09 | Billing labels and due-date price | The joining payment reads Joining, others Renewal; the renewal price is the tier on the due date. | I |
| DSC-09 | Blocked addresses screen | Renders for a Super Admin with the delivery test form, empty states and a screenshot docs/shots/email-suppressions-built.png (no canvas board exists, DC-159) | E |
| EML-01..04 | Email catalog | Every template function has one catalog row with name, when and who; every sample renders subject, html and text with no undefined and only example addresses | U |
| DSC-30 | Email templates screen | A Super Admin sees every template with a Preview link, a preview opens the email in a sandboxed frame with plain text, versions show as chips, an unknown id is not found, a College admin cannot open it (DC-234, no canvas board) | E |
| DSC-08 | College import design | Computed styles of the built import equal board 85 at 1280px for steps 1, 2 and 3; screenshots docs/shots/85-built.png, 85-step2-built.png, 85-step3-built.png; the six imported students appear on Seats and invites | E |
| DSC-10 | Super Admin Dashboard design | Computed styles of the built /events equal board 23 at 1280px (head, buttons, banner, five tiles, Upcoming workshops table, Recently registered); screenshot docs/shots/23-built.png; e2e/ui-events.spec.ts | E |
| DSC-11 | Past events design | Computed styles of the built /events/past (list, chips, row menu) and its Filters popover equal boards 25 and 25b at 1280px; screenshots docs/shots/25-built.png, 25b-built.png; e2e/ui-events.spec.ts | E |
| DSC-12 | Create event design | Computed styles of the built /events/new equal board 24 at 1280px (head, five cards, fields, mode pills, speaker add row, certificate box, checkboxes, buttons); screenshot docs/shots/24-built.png; e2e/ui-events.spec.ts | E |
| APP-01 | Total apps installed | Counts member browsers only; public OSF subscribers and devices are not counted; Super Admin only (DC-168) | I |
| DSC-13 | Attendees design | Computed styles of the built /events/:id/roster, its Filters panel and the Remove confirmation equal boards 26 and 26b at 1280px; screenshots docs/shots/26-built.png, 26b-filters-built.png, 26b-add-built.png, 26b-remove-built.png; e2e/ui-events.spec.ts | E |
| DSC-14 | Attendance design | Computed styles of the built /events/:id/attendance (tiles, tabs, table, pills), the Adjust, Sync and Import dialogs and the Needs review, Duplicates and Audit history tabs equal boards 27 to 27d at 1280px; screenshots docs/shots/27-built.png, 27b-built.png, 27c-*-built.png, 27d-*-built.png; e2e/ui-events.spec.ts | E |
| DSC-15 | Super Admin sign-in design | Computed styles of the built /ops/sign-in and its Unknown account state equal board 22 at 1280px; screenshots docs/shots/22-built.png, 22-error-built.png; e2e/ui-events.spec.ts | E |
| DSC-16 | Issue certificates design | Computed styles of the built /platform/certificates/:id equal board 28 at 1280px; screenshot docs/shots/28-built.png; e2e/ui-events.spec.ts | E |
| DSC-17 | Skills design (member) | Computed styles of the built /student, /student/profile, /student/career-plan (role box, gaps, roadmap, sessions) and /student/internships (assignment card, weekly rows, pills, submit button) equal boards 44 to 47 at 1280px, with a fixture student who has a target role and a week-6 internship (e2e/ui-skills-fixture.ts); screenshots docs/shots/44-built.png to 47-built.png; e2e/ui-skills.spec.ts | E |
| DSC-18 | Verify page design (public) | Computed styles of the built /verify/:id (public header, card 560px / padding 34, brand row, status pill, mono id, 30px name, 2-column grid, speaker panel) equal board 59 at 1280px, signed out; an unknown id shows the not-found card. | E |
| DSC-19 | Speakers list design | Computed styles of the built /speakers (header, table, columns, photo, star, pills, Edit button) equal board 29 at 1280px; the button sits on the heading row. | E |
| DSC-20 | Edit speaker design | Computed styles of the built /speakers/:id/edit (notice, card, photo row, fields, chips, show checkbox, buttons) equal board 29b at 1280px. | E |
| DSC-21 | Speaker pitches design | Computed styles of the built /pitches list, open details card, actions and thank-you dialog equal boards 30 at 1280px. | E |
| DSC-22 | Enquiry trash design | Computed styles of the built /pitches/trash (tabs, table, Restore, Delete permanently dialog) equal board 30b at 1280px. | E |
| DSC-23 | Tips design | Computed styles of the built /tips (New tip card, fields, table, Edit/Delete row, delete confirmation) equal board 35 at 1280px; Edit fills the form; Delete removes the tip. | E |
| DSC-24 | Push notifications design | Computed styles of the built /push (counters, send card, warning, history table, empty state) equal board 36 at 1280px; the counter follows typing; an empty send is refused. | E |
| DSC-25 | Site settings design | Computed styles of the built /site-settings (Club numbers card, rows, Remove, Add number, Save settings) equal board 37 at 1280px; add and remove rows work. | E |
| DSC-26 | Domains design | Computed styles of the built /site-settings/domains (heading button, Name field, table, Edit) equal board 37 at 1280px; Edit opens the rename; New domain adds the typed name. | E |
| DSC-27 | Event trash design | Computed styles of the built /events/trash (table, Restore, Delete permanently, info banner, typed confirmation card) equal board 38 at 1280px; wrong words are refused, the right words delete. | E |
| DSC-28 | Chapters list design | Computed styles of the built /chapters (heading, table, status pills, Open, notice) equal board 39 at 1280px. | E |
| DSC-29 | College Subscription tab | The College header has Overview, Students, Seats, Sessions, Reports, Subscription; the Subscription page shows board 96's heading and Waiting state; the 30-day banner has an Open Subscription button (board 93). | E |
| DSA-01 | College admin sign-in design | Computed styles of the built /college/sign-in equal board 15 at 1280px; screenshot docs/shots/15-built.png | E |
| DSA-02 | Two-step set-up and recovery codes design | Computed styles of /enrol-2fa (board 17) and the recovery codes step (board 18) equal the boards at 1280px; screenshots docs/shots/17-built.png, 18-built.png | E |
| DSA-03 | Enter your 6-digit code design | Computed styles of /login/totp equal board 16 at 1280px, including the wrong-code state; screenshot docs/shots/16-built.png | E |
| DSO-01 | Member Home design | Computed styles of the built Home equal board 08 at 1280px (title, columns, cards, chapter bar, week note); screenshot docs/shots/08-built.png | E |
| DSI-01 | First-time registration design | Computed styles of the built /sign-in/first-time equal board 02 at 1280px; screenshot docs/shots/02-built.png | E |
| DSI-02 | Seat invite design | Computed styles of the built invite page equal board 05 at 1280px including the different-account notice; screenshot docs/shots/05-built.png | E |
| DSI-03 | Access-blocked cards design | Computed styles of the Account deactivated, Chapter not active and Chapter expired cards equal board 06 at 1280px (card padding 26px by owner choice); screenshot docs/shots/06-built.png | E |
| DSE-01 | Session detail design | Computed styles of the built session page of an attended, finished episode equal board 10 at 1280px (title, columns, recap, lounge, attendance, speaker); screenshot docs/shots/10-built.png | E |
| DSE-02 | Signed in on another device dialog design | Computed styles of the built takeover dialog equal board 07 at 1280px; screenshot docs/shots/07-built.png | E |
| DSK-01 | Passport check design | Computed styles of the public /verify/passport/<ID> card equal board 88 at 1280px for Active, Deactivated, Expired and Not found; screenshots docs/shots/88-built.png, 88-notfound-built.png | E |
| DSC-30 | Renew your membership (board 94) | Computed styles at 1280px; year options and locked passing year; master's claim needs the ID card (JPG only) before Continue to payment is on; review states Under review, Approved, Not approved; locked prices; Home reminder with Renew now from 30 days. | E |
| DSC-31 | Payment return and ended states (board 95) | Continue opens the OSF page in a new tab and this page waits; paid report refreshes it into Renewed by itself; Not paid and Cancelled cards; Grace, Seat not kept and Membership ended cards. | E |
| DSC-32 | Renewal reviews (board 100) | Computed styles at 1280px; filters and counts; review panel with ID card; Not approved needs a reason; decisions move the row and counts; View shows a decided claim; the card route refuses anyone not signed in. | E |
| DSC-33 | Billing settings (board 101) | Computed styles at 1280px; rate card, gateway and GST cards, receipt details, payment history; a missing field is refused; a good save shows Saved; GST fields wake when GST is on. | E |
| DSC-34 | Chapter renewals list (board 97) | Computed styles at 1280px: header, search, filter chips, table, status pills, notice ticks, bounced banner; empty state; CSV export. | E |
| DSC-35 | Renewal actions (board 98) | Computed styles at 1280px for the four cards; a missing reference is refused; suspend with a reason; a good renewal flips Grace to Active and shows the flash. | E |
| DSC-36 | College Subscription (board 96) | Computed styles at 1280px for the stepper, choose card, filters, table, summary and warning; Confirm waits for exactly the seat count; Save my choice; Confirm shows Renewed; Waiting when nothing is recorded. | E |
| DSC-37 | Event activity card on the student page | Shows the member's sessions with minutes, attendance and admin adjustments (found by sign-in email in any letter case), the counts, the board 32 note and the empty state; shot docs/shots/student-event-activity-built.png | E |
| DSC-34 | Billing (board 99) | Computed styles at 1280px; Billing tab only for own members and the page sends college members Home; not-open card; history; receipt downloads for a paid row. | E |
| REN-01 | Renewal tier | Passing year after this calendar year is studying; this year or last is under 1 year; earlier is over 1 year (DC-165 examples). | U |
| REN-02 | Renewal tier, calendar | The cut-off moves on 1 January (IST), never on an academic or financial year. | U |
| REN-03 | Master's claim price | Under review or approved prices Rs 1000; refused or none does not lower the price. | U |
| REN-04 | Renewal quote | Price from the rate card, gateway charge as its own line, total; a changed card applies to the next quote. | U |
| REN-05 | Proof gate | Continue to payment is off for a master's claim until approved. | U |
| REN-06 | Renewal dates | Due the day after the 52 weeks; new term 52 weeks from then. | U |
| REN-07 | Reminder days | 30, 14, 7, 1 days and the day. | U |
| REN-08 | Home banner | Starts 30 days out; blue to 2 days, amber at 1 day and on the last day; none after the end. | U |
| REN-09 | Grace | 7 days of grace after the last day, then ended. | U |
| REN-10 | Year options | Years after the year at joining up to the 4th, plus Passed out. | U |
| BIL-01 | Rate card row | The migration seeds one rate card row (Rs 1000, 2500, 5000, 25000; 3%; GST off); a second row is refused. | I |
| BIL-02 | Claims and renewals tables | A master's claim starts under review with its card apart; deleting the member removes claim, card and renewals. | I |
| BIL-03 | Billing settings access | Only Super Admin reads, saves or sees payment history. | I |
| BIL-04 | Billing settings save | Prices accept commas; only changed fields go in the audit log; missing or bad values (price, percent, name, email, GSTIN, GST on without GSTIN or rate) are refused and change nothing. | I |
| BIL-05 | Gateway switch and history | Switch off gives a 0 percent charge; past payments keep their own prices; history lists paid renewals only. | I |
| STB-01 | Student chapter backfill script | Without --yes it only counts; with --yes students take their member's chapter or DOS Club; existing chapters stay; safe to repeat. The test relaxes the NOT NULL column for its own run and restores it. | I |
| BIL-06 | Billing for own members only | A college-paid member gets no Billing data; an own member gets term, due date, price, gateway percent and whether renewal is open. | I |
| BIL-07 | Billing history and opening date | Renewal opens 30 days before the due date; every payment is listed with its status; the current term follows a paid renewal. | I |
| BIL-08 | Receipt PDF | A PDF for a paid renewal of the member's own; unpaid or another member's is 404; a college member 403. | I |
| OSP-01 | OSF price endpoints: access and rate card | Only the OSF server (right key) may ask; the rate card and gateway switch come from the billing settings. | I |
| OSP-02 | OSF quote | Tier decided by One from the India date (also at the India new year); price, charge, total; bad or out-of-range year is 422. | I |
| OSP-03 | OSF renewal amount | Amount by reference with no personal data; unknown or malformed ref is 404; the caller is rate limited. | I |
| REN-11 | Start renewal | A renewal for the next term is made at the rate card price; a second click reuses it. | I |
| REN-12 | Master's gate on start | Start is refused while the claim is under review or not approved; approved prices Rs 1000. | I |
| REN-13 | Payment report | Paid once, extends the term, later reports do not undo it; unknown reference 404. | I |
| REN-14 | Not paid, cancelled, scope | Both are kept and a new click makes a fresh renewal; status shows only the member's own. | I |
| REN-15 | Payment report endpoint | Needs the secret set (503), a valid HMAC signature of the raw body (401), a valid body (400) and a known reference (404); a good report marks it paid with the payment reference. | I |
| REN-16 | Payment address | RENEWAL_PAY_URL plus the reference, https only; missing or bad means not set up. | I |
| REN-17 | ID card file checks | JPG by extension, MIME and first bytes, at most 2 MB, not empty; a renamed PNG is refused. | U |
| REN-18 | Degree level | Required and one of the list. | U |
| REN-19 | Claim stored | Card apart from the claim, starts under review, a new one replaces an unapproved one, an approved one is kept; bad files refused. | I |
| REN-20 | Continue to payment | Only an offered year; passing year untouched; year saved; payment address returned. | I |
| REN-21 | Renew page data | Renew with quote, waiting, renewed, grace, ended, seat not kept, not for a college student with a seat. | I |
| REN-22 | Renewal reviews access | Only Super Admin lists, opens, sees the ID card or decides; the list filters by status and search and counts each; studying price comes from the rate card. | I |
| REN-23 | Claim decisions | Approve and Not approved are logged with the actor; Not approved needs a reason; a decided claim cannot be decided again (409); unknown claim 404. | I |
| REN-24 | Record renewal | New term starts the day after the old one ends (52 weeks); amount due = seats x studying price; a different amount needs a note and is flagged; logged. | I |
| REN-25 | Extend term and Allow access | Both need a reason and are logged; Allow access past the grace makes the chapter Exception until the date, then it stops by itself. | I |
| REN-26 | Suspend with reason and the list | Suspend is logged with the reason and refused twice (409); the list filters and counts by status; Super Admin only. | I |
| REN-27 | Pending renewal | Fewer seats than students records a PENDING renewal and leaves the chapter alone; a second one is refused (409); the admin sees the choose state with the numbers; best attendance is pre-selected. | I |
| REN-28 | Choose and confirm | Save and change the choice (own students only, never above the seats); confirm needs exactly the seat count, applies term and seats, sets the expiry date of students not kept to the new term start, is logged; nothing pending is 404; other chapters untouched. | I |
| REN-29 | No choice needed | A renewal with enough seats is applied at once and the page says No choice needed. | I |
| REN-30 | Not kept: expiry | A student not kept keeps access until the new term start, is then blocked as expired, and stops using a seat and counting in the kept total. | I |
| REN-31 | Not kept: pays again | A PAID individual membership clears the expiry date and the chapter link. | I |
| REM-01 | Reminder schedule | Sends on 30, 14, 7, 1 and 0 days (a missed day catches up), once per day count; to admin, extra address and team copy; records the notice. | I |
| REM-02 | Reminder catch-up | A missed day sends the latest day count passed; an older one is not sent after a newer one. | I |
| REM-03 | Reminder exclusions | No reminder for suspended, deleted or common chapters or while a renewal waits for the college admin; a renewed term gets new reminders. | I |
| REM-04 | Reminder failures | A failed send is retried, a blocked address is recorded as bounced and not retried, no admin address sends nothing. | I |
| SNB-REM | Reminder bounce | A bounce notice flags the reminder with that message id only. | I |
| CHS07 | Chapter student links | Each chapter student row carries its Skills student id (null before first sign-in) so the name opens the main student page. | I |
| MENU4 | Platform menu | The menu has Students but no Upload entry (DC-217). | U |
| JOIN-08 | Passed out has no earliest year | OSF status is stored and locked as Year of study; start year can be any year up to the passing year; a student still studying keeps the five-year window. | I |
| OSP-07 | Quote for passed out | A passed-out visitor has no earliest year in the quote; others keep the window. | I |
| ADM-STU-01 | Super Admin Students list (board 102) | Computed styles at 1280px for title, toolbar, filter pills, table header and rows, status pills, checkbox, selection bar, columns panel, pager; 25 rows with DOS-YYYY-NNNNN codes; no Add student or Upload; server filters and paging; no-match, loading and error states; hiding a column; export uses the visible columns. | E |
| ADM-STU-02 | Student preview (board 103 A) | On a chapter's Students list a name opens the right panel (address carries ?preview=): computed styles at 1280px, the six facts, Close and Open full profile; the open row is tinted. | E |
| ADM-STU-03 | Student full profile (board 103 B) | Address is the student code (the uuid redirects to it); header, five cards and their rows at 1280px; not-found state; a list row opens it; Admin and Viewer cannot open it. | E |
| ADM-STU-04 | Student actions (board 103 C) | Edit details, Change status (with reason), Deactivate sign-in (typed DEACTIVATE 1, certificates and Passport stay) and the 30-day undo, Move to Recycle bin; every action shows in Activity. | E |
| MENU5 | Students menu position | Students sits in the Chapters group right after Chapters (board 102). | U |
| JOIN-09 | Year of study for older members | A member made before the year was stored gets the year OSF reported from the payment record, preselected and not changeable. | I |
| JOIN-10 | Welcome email log | A welcome email that is skipped by the environment guard, refused by the sender, or throws leaves one log line with the reason and payment reference and no address or name. | I |
| DBL-01 | Lazy database client | Importing the client without DATABASE_URL does not throw; the first use does, with the same message. | U |
| DBL-02 | Lazy database client works | With DATABASE_URL set it is one client and queries still run. | U |
| OEM-01 | OSF email call refused | No secret 503, bad signature 401, unknown template, bad address or bad data 400; nothing is sent or stored. | I |
| OEM-02 | OSF lounge code | Sent once from One's template; the same key answers 202 with the same id and sends nothing; the address is not stored. | I |
| OEM-03 | OSF email suppressed or failed | Suppressed 422; a failed send is 503 or 502 and can be sent again with the same key. | I |
| OEM-04 | OSF speaker pitch emails | Thank-you to the speaker, alert with an https link to the admin; a non-https link is 400. | I |
| OEM-05 | OSF email off the live site | Not sent to an address off the test list; the call still answers 202. | I |
| OEM-06 | OSF invitation batch | Each recipient once with a one-click unsubscribe link; repeats are duplicates; over 50 or a bad signature refused; the status call reports each recipient. | I |
| OEM-07 | OSF unsubscribe | Stops later invitations only, never a receipt or reminder; a bounce on file is kept; a forged token does nothing. | I |
| COR-01 | Corporate report refused | No secret 503, bad signature 401, bad body 400; nothing saved or sent. | I |
| COR-02 | Corporate payment recorded | Saved, payer confirmed, club copied; the same report again changes nothing. | I |
| COR-03 | Corporate amounts and failures | A differing price is flagged not refused; no contact email means payer only; a failed send keeps the record. | I |
| COR-04 | Corporate off the live site | Only an address on the test list is emailed. | I |
| SNB-OSF | SES notices for OSF email | Delivery, bounce and complaint notices set DELIVERED, BOUNCED and COMPLAINED on email asked for by the OSF site; a later Delivery does not undo a bounce. | I |
| OEM-08 | Unsubscribe page | GET shows a button and changes nothing; only a POST with a valid token unsubscribes; a bad link says so. | I |
| SNB-LOG | SES notice log lines | A refused SES notice (not set, other topic, bad signature, bad body) logs one line with its reason and no topic, address or message; an accepted notice logs its type and whether it matched a test or OSF email. | I |
| SKL01 | Skills error state | Plain message and Try again, never the server error text | U |
| SKL02 | Student with no mobile is asked at sign-in | Redirected to the details form (no 400 or 500), saves the mobile, then Skills opens | E |
| PRO06 | Details form collects mobile and college | Registered student without them is incomplete; bad mobile, empty college and a mobile used by another student are refused with messages; saving opens the Skills record | I |
| DSE-03 | Certificates card matches board 11 | PDF, PNG and Add to LinkedIn on one row; board button size and gaps | E |
| PRO07 | Registration creates the Student record | First registration and the details form each leave a linked Student, so Students matches Members | I |
| BKS01 | Backfill of Student records | Counts first, writes only with yes, skips incomplete, deactivated and linked members, reports a mobile clash by reason, repeatable | I |
| MWS01 | Members not on the Students list | Live members with no Student record listed with a reason; linked and deactivated members left out | I |
| RGM01 | New-registration email | Finished registration emails the DOS Club inbox with name, email, college, chapter, India time; not off the live site; failure swallowed | I |
| RGM02 | Finish-registration reminder | Sent to signed-in unfinished members only; not twice in 24 hours; not off the live site | I |
| RGM03 | Automatic follow-up reminders | Reminder 2 after 3 days, reminder 3 (last) after 7, never a fourth; only people the button reminded; finished or deactivated people skipped | I |
| PRO08 | Year order error shown with other errors | Start year not before passing-out year is reported even when degree, department or consent are also missing, on both forms | I |
| RST01 | Reset registration | Super Admin and Admin can; Viewer and a not-registered member are refused; record and answers kept; audit row; email sent | I |
| RST02 | Refill after reset | A failed email does not undo it; refilling updates the same student record and registers again | I |
| ASC01 | Super Admin changes own account | Own role or deactivation allowed while another active Super Admin exists; the last one protected | I |
| ADM-STU-05 | Reset registration button and dialog | Same size, type and colours as the sibling actions and dialogs (board 103 C) | E |
| DSC-38 | Edit chapter after DC-249 | Seats, start date and admin email editable and measured like College name; help lines as approved | E |
| DSC-39 | Members not on this list yet | Heading, table, reasons, date format and Send reminder on the Super Admin Students page | E |
| FRD-01 | Qualified rule | 40:00 qualifies, 39:59 does not, a revoked certificate does not | U |
| FRD-02 | Nothing held yet | No rates (null, not 0), no streak, no engagement | U |
| FRD-03 | 20 held example | 16 qualified, 2 partial, 2 missed: 90% attended, 80% qualified, streak 3, longest 4 | U |
| FRD-04 | Upcoming Fridays | Never missed, never break a streak; a held miss does | U |
| FRD-05 | Engagement | 100 x (0.6 qualified + 0.2 attended + 0.2 duration) over the last 12 held; provisional under 4 | U |
| FRD-06 | Duration cap | Time beyond the session length is capped; the average counts attended sessions only | U |
| FRD-07 | Order | The result does not depend on the order the sessions arrive in | U |
| FRD-08 | XP and level | 50 XP per qualified Friday, level = 1 + XP / 500, next step shown | U |
| FRG-01 | Student's own window | Sessions before the chapter start, after its end, test and archived ones are left out | I |
| FRG-02 | Qualified, attended, missed | 40:00 qualifies, 39:59 attends only, a revoked certificate stops qualifying, missed and upcoming told apart | I |
| FRG-03 | 52 Friday grid | Always 52 entries, padded with upcoming | I |
| FRG-04 | Never registered | Held counts are real, nothing attended, no false zero rates | I |
| FRG-05 | Joined late and direct members | Count from the day they joined; a direct member gets 52 weeks from joining | I |
| FRG-06 | Access and flag | A deactivated student is refused; the feature is off unless ONE_FF_FRIDAYS is on | I |
| DSC-40 | My progress page | At 1280px: copy, the four cards and the 52 Fridays grid from the board's numbers, computed styles, screenshot docs/shots/progress-built.png | E |
| DSC-41 | My progress empty state | A student with no held Friday sees the empty message, a dash for engagement and 52 upcoming tiles | E |
| BDG-01 | The 16 badges | Eight learning, four capability, four community, in the owner's order, unique keys | U |
| BDG-02 | Friday tiers | Earned at 10, 20, 30, 40 and 52 qualified sessions, not before | U |
| BDG-03 | Only qualified counts | Attended, missed and upcoming sessions do not count | U |
| BDG-04 | 7-Friday Streak | 7 qualified Fridays in a row; a held miss restarts; an upcoming Friday does not break it | U |
| BDG-05 | Curious Mind | Qualified sessions in 3 different domains; blanks and repeats do not count | U |
| BDG-06 | Badges without a checkable rule | Not evaluated, so nobody earns them by accident | U |
| BDG-10 | Awards are written once | Ten qualified Fridays in three domains earn two badges; a second call changes nothing | I |
| BDG-11 | Revoke and restore | A revoked certificate revokes the badge with a reason; restoring it gives the same award back | I |
| BDG-12 | Given badges | A Super Admin's award shows as earned; other students' awards do not leak | I |
| BDG-07 | First Step rule | Needs a target role and 5 rated skills; either alone is not enough | U |
| BDG-08 | Participant is confirmed, onboarding XP | A typed hackathon never earns Participant by itself; onboarding adds 50 XP once | U |
| BDG-13 | Super Admin gives and removes badges | Reason required, audited, Lead needs Chapter first, a removed award is given back not duplicated | I |
| BDG-14 | Skills-profile badges | First Step and its 50 XP once, and Participant, from the student's Skills record | I |
| DSC-42 | Super Admin Badges section | Give with a reason, empty reason refused, Lead blocked until Chapter, styles from the page | E |
| BDG-15 | Awards table missing | The progress page still gets its badges, unsaved, and the error is logged | I |
| BDG-09 | Welcome badge | Earned by signing in to One and nothing else; the first learning badge | U |
| BDG-16 | Awards table missing, student pages | The hand-given badges show as not given and the page still loads | I |
| MSS-01 | Phone first screen speakers, no sign-in | Starred shown speakers come back with id, name and picture address only; hidden and unstarred ones and private fields never do | I |
| MSS-02 | Phone first screen speakers, none starred | An empty list, so the app hides the speaker row | I |
| MSS-03 | Phone first screen speakers, too many requests | An address over 60 requests a minute gets 429 | I |
| LTB-01 | Local two-step code | The fixed ONE_LOCAL_2FA_CODE passes two-step on a local machine with a local database (DC-354) | U |
| LTB-02 | Local two-step code unset | Without the variable a wrong code is refused | U |
| LTB-03 | Local two-step code on live | Never accepted when ONE_ENV or VERCEL_ENV is production or preview | U |
| LTB-04 | Local two-step code, remote DB | Never accepted when DATABASE_URL is not on this machine | U |
| LTB-05 | Local-machine guard | ONE_LOCAL_TEST=1 plus a local database plus not live; any other case is false (DC-356) | I |
| LTB-06 | Local sign-in link off | /api/dev-login is 404 when the machine is not a local test machine | I |
| LTB-07 | Local sign-in link on | Signs the member in and opens Home; unknown or deactivated members get 404 | I |
| TRQ-01 | Double answer to a team request | The same answer sent twice at once counts once; a different second answer is refused (race found by the local stress test) | I |
| NYR-01 | New year program code | Programs made around midnight IST on 1 Jan 2027 get the India-time year in their code (INT-2027-001), not the UTC year | I |
| JOIN-11 | Joining report log | Each rejected OSF report logs one line with status and reason and no personal data (DC-357) | I |
| ZNL-01 | Zing links without https | LinkedIn and GitHub links work without https:// and with www; saved as https | U |
| ZNL-02 | Zing links still strict | Plain http, look-alike hosts and other sites are refused | U |
| TRN-01 | Team request alerts | A request tells the person asked and a reply tells the sender (bell, no names); the Intro requests switch off keeps push away but not the bell (DC-358) | I |
| TRN-02 | Request: push and email | A new request sends the person asked one push and one email, no names, never twice | I |
| TRN-03 | Request: switch, quiet hours, cap | Switch off stops push and email (bell stays); quiet hours and a full day hold the push for the 09:00 batch; email is not held | I |
| TRN-04 | Reply: push and email | Accepted emails the sender with no contact details; declined sends push only | I |
| TRN-05 | Request reminder | One reminder email after 48 hours for an unanswered request, never more | I |
| TRN-06 | No test addresses | Nothing is sent to an @example.test address even on the live site | I |
| TRN-07 | Report: admin email | A report emails each active Super Admin at once, with report number and reason but no member | I |
| TSL-01 | Web and phone together | A browser session and a phone session are both valid at once (DC-361) | I |
| TSL-02 | Second browser | A second browser replaces the first browser only | I |
| TSL-03 | Second phone | A second phone replaces the first phone only | I |
| TSL-04 | Elsewhere check per kind | The signed-in-elsewhere check and device description look at the same kind only | I |
| TSL-05 | Browser while phone is in | A browser sign-in opens at once and leaves the phone alone | I |
| TSL-06 | Phone sign-in slot | The phone's sign-in uses the phone slot and never touches the browser session | I |
| EGR-01 | Plain reads carry no pictures | Episodes, speakers and hackathons read without their stored pictures, also through relations (DC-363) | I |
| EGR-02 | Lists still show pictures | Sign-in page and speaker list get a picture address for stored and linked pictures | I |
| EGR-03 | Editing keeps the picture | Opening one record gives the real picture, so a save cannot overwrite it | I |
| EGR-04 | Speaker picture still copied | Saving a speaker or event copies the lead speaker's picture onto the event | I |
| SGL-01 | Refused sign-ins are logged | Audit log gets the reason and record id, no email (DC-366) | I |
| SUB-01 | Subscription states with nothing due | Complimentary or active card; waiting only in the last 60 days | I |
| MDL-01 | Delete member: row emptied, sign-in and student record removed, others untouched | I |
| MDL-02 | Delete member keeps payment records and the certificate name | I |
| MDL-03 | Delete member writes one audit entry without personal details | I |
| MDL-04 | Delete member needs the typed word, a Super Admin, and happens once | I |
- PAY-1..3 (DC-369, `mobile/test/screens/`): no renewal from Billing or an ended Passport; no join link on the first screen or the blocked card.
- EXP-1..3 (DC-371): an ended own membership is refused by the phone server but not the website (`tests/integration/mobile-membership-ended.test.ts`); the app shows the plain expired card and signs the member out (`mobile/test/`).
- PRV-1 (DC-371, `tests/unit/privacy-page.test.ts`): /privacy is public and states deletion, payments and contact.
- SPK-1 (`mobile/test/screens/speaker_faces_test.dart`): sign-in speaker photos are full circles inside the ring.
- APL-1, APL-2 (DC-372, `tests/integration/mobile-apple-sign-in.test.ts`): a bad Apple token is refused; an enrolled verified email signs in and links; a hidden relay email is not let in.
- APL-3..6 (DC-372, `mobile/test/screens/apple_sign_in_test.dart`): iPhone only, full width above the three; signs in; closing the sheet is quiet.
- APL-7 (`mobile/test/ios_permission_text_test.dart`): Info.plist explains the camera and photo use.
- PRV-2 (`tests/unit/privacy-page.test.ts`): the privacy page names Apple for the iPhone app.
- APL-8 (`mobile/test/ios_bundle_name_test.dart`): the iPhone bundle name is the full app name.
- UX-1, UX-2, UX-4 (`mobile/test/screens/ux_feedback_test.dart`), UX-3 (`mobile/test/screens/zing_panes_test.dart`): Save stays visible and the chosen row is coloured; gap on empty Events; interests saved in place; no top-of-scroll saved banner.
- UX-5 (`mobile/test/screens/ux_feedback_test.dart`), UX-6 and M19 (`mobile/test/screens/zing_panes_test.dart`): tabs all visible and pinned; per-section save; unsaved changes ask before leaving.
- FRM and NAV-1, NAV-2 (`mobile/test/screens/three_fixes_test.dart`): Save visible and leave question on eight forms; Back goes Home; tab kept.
