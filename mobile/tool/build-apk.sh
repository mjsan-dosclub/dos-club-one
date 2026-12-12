#!/usr/bin/env bash
# One command to get a test APK on a Mac with fvm. Run from anywhere: bash mobile/tool/build-apk.sh
set -euo pipefail
cd "$(dirname "$0")/.."
fvm install 3.50.3
fvm use 3.50.3 --force
fvm flutter --version
fvm flutter pub get
fvm flutter analyze
fvm flutter test
fvm flutter build apk --debug
echo
echo "APK ready:"
ls -lh build/app/outputs/flutter-apk/app-debug.apk
open build/app/outputs/flutter-apk
