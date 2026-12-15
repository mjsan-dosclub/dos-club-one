import 'package:flutter_test/flutter_test.dart';
import 'package:one/auth/pkce.dart';

void main() {
  test('S256 challenge matches the RFC 7636 appendix B example', () {
    expect(
      pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  test('a new verifier is 43 to 128 URL-safe characters and never repeats', () {
    final a = newPkceVerifier();
    final b = newPkceVerifier();
    expect(RegExp(r'^[A-Za-z0-9._~-]{43,128}$').hasMatch(a), isTrue);
    expect(a, isNot(b));
  });

  test('state is URL-safe and at least 16 characters', () {
    final s = newState();
    expect(RegExp(r'^[A-Za-z0-9_-]{16,128}$').hasMatch(s), isTrue);
  });

  test('the challenge is 43 URL-safe characters without padding', () {
    final c = pkceChallenge(newPkceVerifier());
    expect(RegExp(r'^[A-Za-z0-9_-]{43}$').hasMatch(c), isTrue);
  });
}
