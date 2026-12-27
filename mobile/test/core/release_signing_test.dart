import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

void main() {
  test('REL-1 the release build takes its key from the owner file outside the repository and never the debug key (DC-367)', () {
    final g = File('android/app/build.gradle.kts').readAsStringSync();
    expect(g, contains('dos-one-key.properties'));
    expect(g, contains('signingConfigs.findByName("release")'));
    expect(g, isNot(contains('getByName("debug")')));
    expect(g, isNot(contains(RegExp(r'(storePassword|keyPassword)\s*=\s*"'))));
  });
}
