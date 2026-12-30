import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// DC-372: Sign in with Apple, iPhone only. The iPhone shows Apple's own sheet (see ios/Runner/AppDelegate.swift).
abstract class AppleSignIn {
  bool get available;

  /// Apple's signed identity token carrying [nonce]; null when the student closed the sheet or Apple could not finish.
  Future<String?> identityToken(String nonce);
}

class SystemAppleSignIn implements AppleSignIn {
  static const channel = MethodChannel('one/apple_sign_in');

  @override
  bool get available => defaultTargetPlatform == TargetPlatform.iOS;

  @override
  Future<String?> identityToken(String nonce) async {
    try {
      return await channel.invokeMethod<String>('identityToken', {'nonce': nonce});
    } on PlatformException {
      return null;
    }
  }
}
