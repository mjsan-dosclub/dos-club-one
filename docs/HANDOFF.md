# Hand-off: DOS Club One mobile app (Flutter) - 13 Dec 2026

Branch `mobile-app-design`. Read CLAUDE.md, docs/SCOPE.md, docs/DECISIONS.md (DC-263 onward, open OQ rows) and docs/PROGRESS.md first.

## State
- Flutter app in `mobile/`: splash M35, loading M36, sign-in, blocked states, takeover, invite M02, app lock M06/M07, bottom bar + Home M08 (light and dark). Server routes under `/api/mobile` (auth, me, invite, chapter-reminder, home) with tests in tests/integration/mobile-*.test.ts.
- Other tabs (Events, Skills, Hackathons, More) show only their name. Not built: Events M09/M10 + register route, first-time registration M03, theme choice M37, notifications.
- Debug APK built on the owner's Mac with `bash mobile/tool/build-apk.sh` (own Flutter 3.50.3 in ~/flutter-3.50.3; run `export PATH=$HOME/flutter-3.50.3/bin:$PATH`). Output: mobile/build/app/outputs/flutter-apk/app-debug.apk.
- On a Mac, 18 golden (picture) tests fail by pixels because the references were made on Linux. Not an app fault. TODO: make goldens platform-safe (ask owner first, a test change).

## Next task asked by the owner
Install the debug APK in an Android emulator on this Mac and show screenshots. The app has no reachable server: sign-in, Home data, invite and reminder need a dev server (local Postgres + fake data only, never a non-local DATABASE_URL, never read .env*). Ask the owner which dev server the app should call (OQ). The app's API base is set in mobile/lib (see main.dart / auth config).

## Open owner items
- OQ-250: Apple Team ID T2C2X8GFX7 recorded (DC-285); Android fingerprint waits for a Play Console app for com.descienceosclub.one (the "DOS Club OSF" Play app is a different app, do not use its key).
- OQ-253 (cloud APK build) no longer matters on the Mac.
- OQ-264: Home for an unregistered next session; wording of four lines; bell badge.
- Other open OQs are in docs/DECISIONS.md.
