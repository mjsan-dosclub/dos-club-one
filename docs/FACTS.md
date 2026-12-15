# FACTS.md — Verified facts registry

> **Read-only for Claude Code** (enforced in `.claude/settings.json`). Only the PM edits this file.
> A number, colour, font, count, name or rule that is **not** in this file, `docs/PRD.md` or `docs/DECISIONS.md` is **unknown**. Unknown means: ask, do not guess.
> Every fact records *how* it was verified, so it can be checked again.

Verified on **2026-10-11**.

## F1 — Ontology reference data

Source: `reference/Skills_Ontology_Dashboard_1.html` (sha256 `047a8e870b0943c7ea5d2e023b9339288f524a6eeb1e9d3054ca42c0978c4b3b`).
Method: `node scripts/guard/verify-ontology.mjs`, which parses the `DATA`, `LEVELS` and `WORKSHOPS` constants.

| ID | Fact | Value |
|---|---|---|
| F1.1 | Categories (distinct `Category`) | **11** |
| F1.2 | Subcategories (distinct `Category`+`Subcategory`) | **51** ⚠️ *Draft PRD v1.0 said 45. That was wrong; v1.1 corrects it.* |
| F1.3 | Skills (`DATA.skills`), unique `Skill Code` | **165** |
| F1.4 | Roles (`DATA.roles`), unique role names | **103** |
| F1.5 | Roadmaps (`DATA.roadmap` keys, each matches a role) | **103** |
| F1.6 | Proficiency levels (`LEVELS`) L1 Foundation, L2 Practitioner, L3 Senior Practitioner, L4 Lead / Expert, L5 Principal, L6 Distinguished | **6** |
| F1.7 | Workshops (`WORKSHOPS`) | **27** |
| F1.8 | Every role skill code exists in the skills list | true (0 missing) |
| F1.9 | "Enterprise Architect" skills | STPL, ARCH, ITSP, GOVN, EMRG, all L4; track `IC`; levelMin 4, levelMax 5 |
| F1.10 | Roles matching search "agentic" (case-insensitive, role name) | exactly 1: "Agentic AI Engineer" |
| F1.11 | Skill `Source` values | `SFIA 9`, `New (AI gap-fill)` |
| F1.12 | Shapes | skill `{Category, Subcategory, Skill Code, Skill Name, Overall Description, Source}`; role `{role, category, track, levelMin, levelMax, skills[{code,name,level}]}`; roadmap step `{level, levelNum, whatYouDo, tools, next}`; level `{n,name,desc}`; workshop `{n, t (title), r (role · level text)}` |
| F1.13 | Roles have **no numeric ID** in the source | They are keyed by name. The DB must generate IDs and keep `name` unique. |

## F2 — Website typography (descienceosclub.com)

Method: read the production stylesheet `/_next/static/chunks/09j5exdg_hnnp.css` and its CSS custom properties.

| ID | Token on site | Value |
|---|---|---|
| F2.1 | `--font-display` | **Manrope** since DC-345 (was Space Grotesk on the public website), weights 400/500/600/700 |
| F2.2 | `--font-mono` | system monospace, real code and key material only since DC-345 (was JetBrains Mono) |
| F2.3 | `--font-sans` (body) | **system UI stack**: `ui-sans-serif, system-ui, sans-serif`. The site does **not** load Inter. |

The old dashboard HTML uses Space Grotesk + Inter. The portal follows the **website** (F2.1–F2.3) unless the PM decides otherwise (D2).

## F3 — Website colour tokens (light theme, verified)

| ID | Site token | Hex | White text on it | On page bg #F4F7F9 |
|---|---|---|---|---|
| F3.1 | `--color-accent` (blue) | `#1593C3` | 3.50 ✗ text | 3.26 (UI/icons only) |
| F3.2 | `--color-accent-dark` | `#0D6B90` | **5.96 ✓** | **5.54 ✓** |
| F3.3 | `--color-primary` (green) | `#4CAF50` | 2.78 ✗ | 2.58 ✗ |
| F3.4 | `--color-primary-dark` | `#2F8A36` | 4.37 (large/bold text only) | 4.06 (large only) |
| F3.5 | `--color-primary-soft` | `#8BD08E` | ✗ decorative only | ✗ |
| F3.6 | `--color-deep` | `#0C3346` | 13.31 ✓ | 12.37 ✓ |
| F3.7 | `--color-fg` (text) | `#10222B` | — | 15.18 ✓ |
| F3.8 | `--color-muted` | `#5B6F79` | — | 4.89 ✓ |
| F3.9 | `--color-ink` (page bg) | `#F4F7F9` | | |
| F3.10 | `--color-ink-soft` / `--color-ink-2` | `#EAEFF3` / `#DFE7ED` | | |
| F3.11 | `--color-line` / `--color-stroke` | `#10222B1F` / `#0C33461F` | | |
| F3.12 | `--color-surface` | `#FFFFFF` | | |
| F3.13 | Site radii | md .375rem · lg .5rem · xl .75rem · 2xl 1rem · 3xl 1.5rem | | |

Contrast values come from the WCAG 2.1 relative-luminance formula and were computed in this session.

**Consequence:** white text on the brand gradient or on `#4CAF50` / `#1593C3` **fails WCAG AA**. Draft PRD v1.0 §7.2 asked for a "gradient fill with white text" primary button, which is non-compliant. v1.1 fixes this.

## F4 — Logo

`reference/logo.png` (sha256 `d85dfe5d…4d25`): circular blue → teal → green gradient, white "DOS" wordmark and "CLUB", mint dots top-right. The logo-sampled hexes in PRD v1.0 (`#1695BE #0CA394 #02B162 #70D4B8`) were **eyeballed estimates and never verified**. Use the F3 site tokens instead.

## F5 — Brief from the PM (verbatim intent)

- Light "liquid glass" theme, Google One-style platform feel.
- Admin authentication with Google Authenticator (TOTP).
- Master table: upload students (bulk) and add students manually.
- Student module datatable: bulk delete, bulk status update, preview, update student information.
- Students are DOS Club members. Known data: personal info, degree, department, DOS Club batch (batch year). Entry level.
- Phase 2: students log in and complete a job-portal-style profile (Naukri / Indeed).
- 
# Proposal for the PM: add canvas colours to docs/FACTS.md
FACTS.md is read-only for Claude Code, and guard test GRD-03 requires every hex in `src/styles/tokens.css` to appear in FACTS.md.
The design canvas (artifact 94b77583-08d5-49a1-af89-56094da28925, screens 02, 05, 06, 07, Main) uses the colours below that FACTS.md does not have.
Paste this block into FACTS.md after F3.13 (the source is the canvas, owner-approved by DC-011), then tell Claude Code.

| ID | Fact (design canvas) | Value |
|---|---|---|
| F3.14 | Card / input border | `#DCE5EA` |
| F3.15 | Danger (badge text, error icon) | `#C0392B` |
| F3.16 | Danger tint (badge and notice background) | `#FBE9E7` (owner order 3 Dec 2026, DESIGN-SPEC section 2; was `#FBE7E4`) |
| F3.17 | Warning (badge text) | `#B7791F` |
| F3.18 | Warning tint | `#FBF1DD` |
| F3.19 | Info tint (blue notice, "Seat invite" badge) | `#E3F3FA` |
| F3.20 | Success tint ("Active" badge) | `#E6F3E7` |
| F3.21 | Provider icon chip background | `#EAF0F3` |
| F3.22 | Input placeholder text | `#9AA9B1` |
| F3.23 | Starred-speaker star | `#E0A100` |
| F3.24 | Disabled button background (DESIGN-SPEC section 2, owner order 3 Dec 2026) | `#EEF2F4` |
| F3.25 | Disabled button text (DESIGN-SPEC section 2, owner order 3 Dec 2026) | `#6B7B84` |
| F3.26 | Muted text on DOS Club One screens (DESIGN-SPEC; one digit from F3.8) | `#5B6F7A` |
| F3.27 | Switch off track (DESIGN-SPEC section 4, owner approval 3 Dec 2026) | `#C9D6DD` |
| F3.28 | Unchecked checklist circle border (canvas board 86, owner approval 3 Dec 2026) | `#B8C7CF` |
| F3.29 | Unread notification row wash (canvas boards 77 and 78, owner approval 4 Dec 2026) | `#F2F9FD` |
| F3.30 | Bulk upload drop zone fill (canvas board 79, owner approval 5 Dec 2026) | `#F6FBF6` |
| F3.31 | Bulk upload Needs fix row fill (canvas boards 80 and 81, owner approval 5 Dec 2026) | `#FFF8F6` |
| F3.32 | Bulk upload Skipped row fill (canvas boards 80 and 81, owner approval 5 Dec 2026) | `#FFFBF2` |
| F3.33 | Bulk upload importing skeleton (canvas board 81, owner approval 5 Dec 2026) | `#DCEFE0` |
| F3.34 | Import preview Valid row fill (canvas board 84, owner approval 5 Dec 2026, OQ-152) | `#F2F9F3` |
| F3.35 | Import preview summary fill (canvas board 84, owner approval 5 Dec 2026, OQ-152) | `#EAF3F7` |
| F3.36 | Darker green for menu text on the tinted background (owner answer to OQ-220, DC-234) | `#26752E` |
| F3.37 | Darker grey for the header search placeholder (owner answer to OQ-220, DC-234) | `#66767F` |

Notes: the canvas muted text is `#5B6F7A`; FACTS F3.8 has `#5B6F79` (one digit apart), so the build uses F3.8. The canvas uses `#2F8A36` (F3.4) as the button fill with white text; F3.4 is "large/bold text only" (4.37:1), so the 12.5px button labels are below 4.5:1. The owner chose this look in the canvas.
These also settle the open D3 item (danger and warning hues) in tokens.css.



Badge hues: owner approved adding these on 9 Dec 2026 (DC-256, DC-258). Used only by the badge icons on My progress.

| ID | Use | Hex |
|---|---|---|
| F3.B1 | Badge colour | `#7F8BA0` |
| F3.B2 | Badge colour | `#E8EAEE` |
| F3.B3 | Badge colour | `#E3F1E4` |
| F3.B4 | Badge colour | `#E0F1F8` |
| F3.B5 | Badge colour | `#7A4FD8` |
| F3.B6 | Badge colour | `#EDE6FA` |
| F3.B7 | Badge colour | `#2A9D8F` |
| F3.B8 | Badge colour | `#DFF2EF` |
| F3.B9 | Badge colour | `#C28A32` |
| F3.B10 | Badge colour | `#F6EEE1` |
| F3.B11 | Badge colour | `#E07848` |
| F3.B12 | Badge colour | `#FBE6DC` |
| F3.B13 | Badge colour | `#4F7BE8` |
| F3.B14 | Badge colour | `#E0E8FB` |
| F3.B15 | Badge colour | `#3F63D9` |
| F3.B16 | Badge colour | `#E6EBFB` |
| F3.B17 | Badge colour | `#3A8BA8` |
| F3.B18 | Badge colour | `#E4EFF4` |
| F3.B19 | Badge colour | `#3E9170` |
| F3.B20 | Badge colour | `#E5F1EC` |
| F3.B21 | Badge colour | `#8A3FD8` |
| F3.B22 | Badge colour | `#F0E6FB` |
