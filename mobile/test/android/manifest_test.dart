import 'dart:io';
import 'package:flutter_test/flutter_test.dart';

void main() {
  final manifest = File('android/app/src/main/AndroidManifest.xml').readAsStringSync();

  test('SEC-AND-1 Android backup is switched off, so the saved sign-in and personal data are not copied to a backup', () {
    expect(manifest, contains('android:allowBackup="false"'));
    expect(manifest, contains('android:dataExtractionRules="@xml/data_extraction_rules"'));
  });

  test('SEC-AND-2 the data extraction rules exclude everything from cloud backup and from phone-to-phone transfer', () {
    final rules = File('android/app/src/main/res/xml/data_extraction_rules.xml').readAsStringSync();
    expect(RegExp('<cloud-backup>').hasMatch(rules), isTrue);
    expect(RegExp('<device-transfer>').hasMatch(rules), isTrue);
    expect(RegExp(r'<exclude domain="(root|file|database|sharedpref|external)"').allMatches(rules).length, greaterThanOrEqualTo(10));
  });

  test('SEC-AND-3 the app is not debuggable in the manifest and asks only for internet and biometric permission', () {
    expect(manifest, isNot(contains('android:debuggable')));
    final perms = RegExp(r'uses-permission android:name="([^"]+)"').allMatches(manifest).map((m) => m.group(1)).toSet();
    expect(perms, {'android.permission.INTERNET', 'android.permission.USE_BIOMETRIC'});
  });
}
