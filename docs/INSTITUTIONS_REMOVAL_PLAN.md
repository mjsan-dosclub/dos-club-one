# Plan: remove the institutions table and API (OQ-91)

Status: plan only, nothing built. Needs the owner's answers in section 4 before any code. Written 5 Dec 2026.

## 1. What exists today [read]
- `Institution` (table `institutions`, schema `public`): name, nameKey, shortCode, city, state, isPartner, isActive. [prisma/schema.prisma:91]
- `Student.institutionId` is required (not null) with a foreign key and an index. [prisma/schema.prisma:192, 212, 232]
- `StudentEducation.institution` is a plain text field, not a link. [prisma/schema.prisma:554] It is not affected.
- About 800 mentions in `src`, in 36 non-generated files. The heaviest: students list and edit (students.ts, student-form, students-table), Insights and its ready export, reports, internships, student upload (wizard, templates, students-upload), masters API and import, Passport header, member profile.
- 8 integration tests and 6 e2e specs plus the helpers and seeds build or read institutions.
- The Masters page for institutions is already gone (DC-137). The API `/api/masters/institutions` and its import and template still answer.

## 2. What "remove" can mean
| Option | What it does | Risk | Effort |
|---|---|---|---|
| A. Close the door | Remove only the API routes, import and template for institutions. Keep table and student link. | Low. Nobody can add a college by hand any more, so new institutions can only come from the student upload. | Small, about 1 day |
| B. Chapter replaces institution (full) | Student record links to the chapter, not to an institution. Drop the table in a last step. | High. Touches reports, Insights, upload, Passport, 14 test files, and a production data migration. | Large, about 4 to 6 days plus an owner-run migration |

Recommendation: do A now, plan B as its own milestone once the answers in section 4 are known.

## 3. Plan for option B (expand, migrate, contract)
One branch, three migrations, each run by the owner with `prod:migrate`. Nothing runs against a live database from this session.

1. **Expand (safe, reversible).** Make `Student.institutionId` optional. Add `Student.chapterId` (optional) with its own index. Both columns live side by side.
2. **Backfill (one script, dry run first).** For every student, match the institution to a chapter by name (the match key is lowercase, trimmed name, as in `nameKey`). Print three lists: matched, no chapter found, several chapters found. Nothing is guessed: unmatched students stay on their institution until the owner maps them by hand.
3. **Switch the code.** Reads use the chapter name where the institution name was shown (students table, edit form, Insights and export, reports, Passport header, internships, member profile). Student upload takes the college from the chapter chosen for the upload, or from the matched chapter, not from an institutions list. Update seeds and fixtures.
4. **Contract (only after the owner checks the backfill report).** Drop `institutionId`, its index and the foreign key, then drop the `institutions` table. Remove the generated model, `MASTER_TYPES` entry, masters import and template, and the institutions branch in `server/masters.ts`.
5. **Tests.** Replace every institution fixture with a chapter. New tests: BF-01 backfill dry run lists matched and unmatched and writes nothing; BF-02 backfill with `--yes` is repeatable; STU tests keep passing with the chapter name; guard test still proves no migration touches OSF tables.

## 4. Questions the owner must answer first
1. Is the legacy T-Portal app still running against the same `students` and `institutions` tables? If yes, dropping them breaks it. (Both are in schema `public`, not `one`.)
2. Which wins when a student's college has no chapter yet: block the upload, or create the chapter from the upload?
3. Do students who have no chapter (B2C passed-out students) keep a free-text college, as `Member.college` does today?
4. Is `students` meant to stay as the record of the old T-Portal, or should it be folded into `members` later? That decides whether `chapterId` goes on `Student` at all.
5. May the Insights export and the reports show the chapter name where they showed the institution name, with the same column titles?

## 5. What I will not do
- No migration or backfill run from this session.
- No guess when a name does not match a chapter.
- No drop of the table before the owner has read the backfill report.

## 6. Proposed answers (from the code and docs; the owner confirms or changes each one)
1. **Legacy T-Portal still on the same tables?** I cannot see this from the code. [read] SCOPE.md line 50 says this app's code base is T-Portal and it is merged into One, so there should be one app. The owner confirms that no separate T-Portal deployment still connects to this database (check the Vercel projects and the Supabase connection list). If one does, option B waits.
2. **College with no chapter at upload.** Proposed: the upload takes the chapter of the college admin who is signed in, so no college name has to be matched and no chapter is created by the upload. A super admin upload must choose the chapter first.
3. **Students with no chapter (B2C passed-out).** Proposed: they stay on the common DOS Club chapter and keep the free-text college that `Member.college` already holds. [read: prisma/schema.prisma:763, 768]
4. **`students` table future.** [read: prisma/schema.prisma:759] The `Student` row is the Skills record, made on first need from a member, and the member already has `chapterId`. Proposed: do not add `chapterId` to `Student`. Reads go Student, then Member, then Chapter. Step 1 of section 3 shrinks to making `institutionId` optional. The backfill then only has to cover students that have no member. The owner or I count those with a read-only query before step 4.
5. **Reports and Insights.** Proposed: yes, same column titles, chapter name in place of the institution name.

If these are accepted, option B changes as follows: no new column, a smaller backfill, and the contract step waits for the read-only count in answer 4 to be zero or mapped by hand.
