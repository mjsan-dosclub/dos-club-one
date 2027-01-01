import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

// APL-8 (DC-372): App Store Connect refused the short name "one" as already taken (error 90129).
void main() {
  test('APL-8 the iPhone bundle name is the full app name', () {
    final plist = File('ios/Runner/Info.plist').readAsStringSync();
    expect(RegExp('<key>CFBundleName</key>\\s*<string>([^<]*)</string>').firstMatch(plist)?.group(1), 'DOS Club ONE');
  });
}
