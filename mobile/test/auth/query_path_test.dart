import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:one/auth/one_api.dart';

/// A question mark inside a path must reach the server as the start of the query, not as part of the path (DC-351).
void main() {
  Uri? seen;
  HttpOneApi api() => HttpOneApi(
        base: Uri.parse('https://one.example.test'),
        client: MockClient((r) async {
          seen = r.url;
          return http.Response(jsonEncode({'current': null, 'query': '', 'roles': []}), 200);
        }),
        retryWait: Duration.zero,
      );

  test('QRY-1 Change target role asks /api/mobile/target-role with ?q=, not a path that ends in %3F', () async {
    await api().targetRole('tok', 'data analyst');
    expect(seen!.path, '/api/mobile/target-role');
    expect(seen!.queryParameters, {'q': 'data analyst'});
    expect(seen.toString(), isNot(contains('%3F')));
  });

  test('QRY-2 an empty search is /api/mobile/target-role?q=', () async {
    await api().targetRole('tok', '');
    expect(seen!.path, '/api/mobile/target-role');
    expect(seen!.hasQuery, isTrue);
  });

  test('QRY-3 Find teammates for one hackathon asks /api/mobile/hackathons/team with ?h=', () async {
    try {
      await api().team('tok', 'h 1/x');
    } on Object {
      // the fake answer is not a team; only the address matters here
    }
    expect(seen!.path, '/api/mobile/hackathons/team');
    expect(seen!.queryParameters, {'h': 'h 1/x'});
  });
}
