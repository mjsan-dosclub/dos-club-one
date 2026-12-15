import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';

/// RFC 7636 (PKCE), method S256. The server checks the same rules in
/// `src/server/mobile/handoff.ts` (verifier 43 to 128 characters, challenge 43).
String _random(int bytes) {
  final r = Random.secure();
  return base64Url.encode(List<int>.generate(bytes, (_) => r.nextInt(256))).replaceAll('=', '');
}

String newPkceVerifier() => _random(32); // 43 characters

String newState() => _random(24); // 32 characters

String pkceChallenge(String verifier) =>
    base64Url.encode(sha256.convert(ascii.encode(verifier)).bytes).replaceAll('=', '');
