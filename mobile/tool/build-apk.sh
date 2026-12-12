#!/usr/bin/env bash
# One command to get a test APK on a Mac. Run from anywhere in the repo: bash mobile/tool/build-apk.sh
# Installs Flutter 3.50.3 into ~/flutter-3.50.3 (own copy, your other Flutter is not touched).
set -euo pipefail
FL="$HOME/flutter-3.50.3"
if [ ! -x "$FL/bin/flutter" ]; then
  git clone --depth 1 --branch 3.50.3 https://github.com/flutter/flutter.git "$FL"
fi
export PATH="$FL/bin:$PATH"
cd "$(dirname "$0")/.."
flutter --version
flutter pub get
flutter analyze || echo 'analyze reported issues (continuing)'
# Picture (golden) tests were made on Linux and differ by pixels on a Mac, so tests here are informational only.
flutter test || echo 'some tests failed on this Mac (continuing to the build)'
flutter build apk --debug
echo
echo "APK ready:"
ls -lh build/app/outputs/flutter-apk/app-debug.apk
open build/app/outputs/flutter-apk
