# M6 proposal: Student Skills area on One sign-in (college chapter students)

Source: PLAN M5 row "Skills (ontology, My record, profile, career plan, internships, nudges)", SCOPE "Skills student nudges (N06)", DC-071 (college chapter first). Facts below were read from the code this session.

## 1. What exists today
- The Skills pages for a student (`/student/profile`, `/student/career-plan`, `/student/internships`, My record on `/student`) are the old T-Portal pages. They sign in with a student password and an authenticator (`StudentUser`, `StudentSession`) and hang off the old `Student` table (institution, degree, department, batch, graduation year).
- One students sign in with Google, Microsoft or GitHub and live in `one.members`. SCOPE says there are no student password or authenticator pages. So today a One student cannot reach any of the Skills pages.
- Admin side (ontology, internships, insights) works and reads the old `Student` table.
- The data tables for profile exist: skills, projects, internships, certifications, tools, resume, profile (`Student*` models), plus the ontology (roles, skills).

## 2. The one decision: how a One student gets a Skills record
| | A. Link Member to a Student record | B. Move the Skills data to Member |
|---|---|---|
| Idea | When a member finishes the profile (DC-070) create or find a `Student` row for them (by email) and use the existing pages and tables. | Re-key all `Student*` tables to `one.members`. |
| Effort | Medium: sign-in swap on the 4 student pages, a link table, a creation rule for the required `Student` fields (degree, department, batch, institution, graduation year). | Large: every table and query changes, admin pages too. |
| Risk | The old `Student` table has many required fields One does not collect. Needs a rule (decision below). | High before 15 Dec. |
Recommendation: **A**, with the college chapter as the batch and the profile years as start and graduation year.

## 3. Build steps (A)
1. Link table `one.member_student_links` (member id to student id) and a "find or create Student for this member" function (tests: idempotent, one student per member, never touches real OSF data).
2. Replace `requireStudentPage` on the four student pages with the One member gate (registered plus both years). Remove the old student login, activate, forgot, totp, recovery, enrol and change-password pages (dead under SCOPE).
3. Home page shows the link to My profile, Career plan and Internships; keep the Friday sessions as they are.
4. Nudges (N06): in-app only first; push after.
5. Tests per step; one branch, one PR.

## 4. Decisions for you
1. A or B? (I recommend A.)
2. The old `Student` table needs degree and department. Does the college add them with the student (name and email only today), or does the student fill them in the profile? This decides whether I add two more mandatory profile fields. My suggestion: the student fills degree and department in the profile (two dropdowns from the existing Masters lists).
3. Nudges first as in-app only, push later: OK?
4. Remove the old student password pages now: OK?
