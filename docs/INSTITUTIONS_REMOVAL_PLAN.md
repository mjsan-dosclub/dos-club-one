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

## 6. Owner answers (5 Dec 2026, chat) and what follows
1. **T-Portal is not involved.** DOS Club One is a new application and T-Portal was only a sample project. So no old app depends on `students` or `institutions`, and nothing has to stay for it. Option B is open.
2. **Upload only into an existing chapter.** A chapter is created first, one at a time. Only then can students be uploaded into it. The upload never creates a chapter and never matches a college name.
3. **B2C students go to the DOS Club (common) chapter by default.** A Super Admin cannot delete that chapter. A Super Admin can update it so it can receive notifications. [read] Delete already refuses the common chapter (`collegeChapter` only finds COLLEGE chapters, src/server/chapters.ts:128, 180). [read] Update is also limited to COLLEGE chapters (src/server/chapters.ts:137), so the "update it to receive notification" part is not built yet. See task C below.
4. **Students are mapped to a chapter id. An institution id belongs to a different project.** So `Student` gets `chapterId`, and `institutionId` goes away entirely. (This replaces my earlier proposal to read the chapter through the member.)
5. **Reports:** not worked on yet, so there is nothing to decide now. When Reports and Insights are built, they use the chapter name. No change to existing screens is needed for this answer.

### Revised plan for option B
Order of work, each step its own small commit and test, one branch:
- **A. Expand.** Add optional `Student.chapterId` (foreign key, index). Make `Student.institutionId` optional. Owner runs `prod:migrate`.
- **B. Backfill.** A script with a dry run first. A student with a member gets that member's chapter. A student with no member goes to the DOS Club chapter. It prints the counts of each and writes only with `--yes`. Because the old students were sample data, the owner may prefer to delete them: say so and the backfill is skipped.
- **C. Common chapter edit.** Allow a Super Admin to update the DOS Club chapter's notification address only (name, seats and dates stay fixed), and keep delete and suspend blocked. Needs a test and a screen check against board 39.
- **D. Switch the code.** Student list, edit form, upload, Passport header, member profile and Insights read and write `chapterId`. The upload takes the chapter from the page it is started on. Seeds and fixtures use chapters.
- **E. Contract.** Make `chapterId` required, drop `institutionId`, then drop the `institutions` table. Remove the generated model, the masters entry, the import and template, and the institutions branch in `server/masters.ts`. Owner runs `prod:migrate`.

Nothing runs against a live database from this session.
