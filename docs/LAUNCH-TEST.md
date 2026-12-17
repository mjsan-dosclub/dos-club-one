# Launch test (DC-353)
All of this runs on this machine only, against its own database `dos_launch`. Nothing touches the live site.

## 1. Build the test club (about 20 seconds, safe to repeat)
```bash
npx tsx --conditions=react-server scripts/local-test-world.ts
```
80 fake students (`lt-student-01@example.test` to `lt-student-80@example.test`) in 5 chapters, skills and target roles from the real ontology, 10 past Friday sessions with attendance and certificates, one upcoming session, Connect cards, and 41 real India hackathons from `prisma/local-test/hackathons-india.json` (each has its source link; check dates on the official page before relying on them).

## 2. Start the app against it
```bash
npm run build
```
```bash
DATABASE_URL=postgresql://dos:dos-local-only@127.0.0.1:54329/dos_launch ONE_LOCAL_TEST=1 ONE_LOCAL_2FA_CODE=123456 npx next start -p 3400
```
Admin two-step code on this machine only: `123456` (DC-354). Students have no two-step.

## 3. Automatic checks
```bash
npx tsx scripts/local-test-stress.ts --students=80 --rounds=3
```
```bash
APP_ENCRYPTION_KEY=$(node -e 'process.stdout.write(require("crypto").randomBytes(32).toString("base64"))') npx tsx --conditions=react-server scripts/local-test-flows.ts
```
The first signs in every student at once and opens 13 student pages each. The second runs team matching for all 80 at once (ask, answer, double-click race) and checks the saved numbers.

## 4. Your 6-browser session
Three normal windows and three private windows (private windows keep their own cookies). One link each:

| Window | Link |
|---|---|
| 1 normal | http://localhost:3400/api/dev-login?email=lt-student-01@example.test |
| 2 normal | http://localhost:3400/api/dev-login?email=lt-student-02@example.test |
| 3 normal | http://localhost:3400/api/dev-login?email=lt-student-03@example.test |
| 4 private | http://localhost:3400/api/dev-login?email=lt-student-04@example.test |
| 5 private | http://localhost:3400/api/dev-login?email=lt-student-05@example.test |
| 6 private | http://localhost:3400/api/dev-login?email=lt-student-06@example.test |

Super Admin: open http://localhost:3400/ops/sign-in. User `lt-super-admin@example.test`; the world script prints a fresh password in your terminal each time you run it (it is not saved anywhere). At first sign-in it asks you to set up two-step: scan the code as usual or type `123456` (local machine only).

Scenarios (write down anything odd with the window number and the time):
1. Each window: Home, Events (register for next Friday), Certificates, Skills, Career plan. Numbers must look real and belong to that student only.
2. Hackathons, Zing profile: change interests; open Aha picks; save two hackathons.
3. Find your team: windows 1 and 2 pick the same hackathon; each asks a teammate. Windows that receive a request accept or decline. After accept, both sides see LinkedIn, GitHub and Discord.
4. Window 3 answers the same request twice quickly (double click). It must count once.
5. Windows 4 to 6: block someone and report someone; the Super Admin sees the report.
6. Super Admin: Students list (80), a chapter, Members not listed, Reset registration on one student.

## 4b. The same scenarios by script
```bash
APP_ENCRYPTION_KEY=$(node -e 'process.stdout.write(require("crypto").randomBytes(32).toString("base64"))') npx tsx --conditions=react-server scripts/local-test-scenarios.ts
```
Needs the app on port 3400. Signs in windows 1 to 6 with their own cookies, loads 11 pages each, then runs scenarios 1 to 5 (register, Zing profile without https, save hackathons, ask, accept, double answer, block and report, Super Admin bell).

## 5. Not covered here
Real payment, real email and the live OSF webhook can only be checked on the live site (DC-353 E).
