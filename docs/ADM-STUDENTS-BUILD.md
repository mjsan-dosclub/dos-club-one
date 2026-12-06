# SUPER ADMIN STUDENTS: build instruction (boards 102, 103)

Read CLAUDE.md (section 10 binds), docs/DESIGN-SPEC.md and DC-215 in docs/DECISIONS.md. Canvas artifact 94b77583-08d5-49a1-af89-56094da28925, boards `project/102-AdmStudents.dc.html` and `project/103-AdmStudentProfile.dc.html`. Copy styles from the board HTML. Do not redesign. Anything not on the boards: `TODO(QUESTION)`.

## Board 102: Students list (Super Admin, Platform menu, "Students" under Chapters, after Sharing reviews)
- Title "Students". There is NO "Add student" button anywhere: students are added only through Chapters.
- Toolbar: search (name, email, phone or code), then Columns and Export (pill buttons, right). Second row: filters Chapter, Department, Degree, Status, Grad. year (pill dropdowns, label then value), Clear filters.
- Table columns in this order: row checkbox, Code (format `DOS-YYYY-NNNNN`, YYYY = graduation year, already in use), Name, Email, Phone, Chapter (blue link to the chapter), Department, Grad. year, Status pill. Status comes from the Student Statuses master (Active green, Inactive grey, Alumni blue, Suspended amber, Dropped red); never hard-code the list. Department, Degree, Chapter and Status filters use the masters (fixed lists).
- Row selection shows a bar above the table: n selected, Change status, Move to Recycle bin (soft delete), Clear. 25 rows per page, footer "Showing 1 to 25 of N", Previous, Page x of y, Next.
- Columns panel: checkbox per column, Name always shown. Export uses the visible columns and filters, escapes cells starting `= + - @`, and is logged (CLAUDE.md section 6).
- States as drawn: loading, no students yet (button Go to Chapters), no match (Clear filters), error (Try again), export ready.
- Server side: Super Admin only. Filters, search and paging run on the server.

## Board 103: Student preview and full profile
- A. Preview: on a chapter's Students list, a click on a row opens a right panel: name, email, status pill, chapter link, Code, Phone, Department, Grad. year, Attended, Certificates, buttons Close and Open full profile.
- Chapter student list: clicking a row opens this panel.
- B. Full profile page: name and email at the top (same as the preview), status pill, chapter link, Back to Students. Cards: Profile, Membership (with the sign-in account state Invited, Active or Deactivated), Attendance and certificates, Skills and Passport, Activity. Address is by student code.
- Header actions (Super Admin, all logged with old and new value): Edit details (dialog on the board), Change status (Student Statuses master, optional reason), Deactivate sign-in (typed confirmation `DEACTIVATE 1`, 30-day undo, certificates and Passport stay), Move to Recycle bin (soft delete; only a Super Admin purge from the Recycle bin deletes for good).
- States: loading, not found, error. Every Super Admin view is logged.
- Fields shown are only those on the board. Sample values on the boards are fake.

## Definition of done and order
Per page: Playwright computed-style test, 1280px screenshot in docs/shots, difference list in PROGRESS.md, loading, empty and error states, `npm run verify`. Order: 1. menu item and list (102), 2. preview, 3. full profile (103).
Report per page, max 6 lines: board, test result, screenshot path, differences.
