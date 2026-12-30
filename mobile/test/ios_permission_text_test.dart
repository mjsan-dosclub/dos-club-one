import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

// APL-7 (DC-372): the ID-card picker uses the camera and photos, so the iPhone app must say why.
void main() {
  test('APL-7 Info.plist explains the camera and photo use', () {
    final plist = File('ios/Runner/Info.plist').readAsStringSync();
    String? textOf(String key) => RegExp('<key>$key</key>\\s*<string>([^<]*)</string>').firstMatch(plist)?.group(1);
    expect(textOf('NSCameraUsageDescription'), 'DOS Club ONE uses the camera to take a photo of your ID card.');
    expect(textOf('NSPhotoLibraryUsageDescription'), 'DOS Club ONE uses your photos so you can choose a picture of your ID card.');
  });
}
