import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:one/auth/one_api.dart';

void main() {
  const ok = {'current': null, 'query': '', 'roles': []};

  HttpOneApi api(MockClient c) => HttpOneApi(base: Uri.parse('https://one.example.test'), client: c, retryWait: Duration.zero);

  test('RTY-1 a read that gets a server error is asked once more and then works (DC-350)', () async {
    var calls = 0;
    final a = api(MockClient((r) async => ++calls == 1 ? http.Response('boom', 500) : http.Response(jsonEncode(ok), 200)));
    final d = await a.targetRole('tok', '');
    expect(calls, 2);
    expect(d.roles, isEmpty);
  });

  test('RTY-2 a read that cannot connect is asked once more and then works', () async {
    var calls = 0;
    final a = api(MockClient((r) async {
      if (++calls == 1) throw http.ClientException('no route');
      return http.Response(jsonEncode(ok), 200);
    }));
    await a.targetRole('tok', '');
    expect(calls, 2);
  });

  test('RTY-3 two failures in a row still show the error, and a refused sign-in is not repeated', () async {
    var calls = 0;
    final a = api(MockClient((r) async {
      calls++;
      return http.Response('boom', 503);
    }));
    await expectLater(a.targetRole('tok', ''), throwsA(isA<HomeUnavailable>()));
    expect(calls, 2);
    calls = 0;
    final b = api(MockClient((r) async {
      calls++;
      return http.Response('', 401);
    }));
    await expectLater(b.targetRole('tok', ''), throwsA(isA<HomeUnauthorized>()));
    expect(calls, 1);
  });
}
