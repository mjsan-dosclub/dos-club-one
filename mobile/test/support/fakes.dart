import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/auth_models.dart';
import 'package:one/auth/browser_sign_in.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/auth/session_store.dart';

class MemoryStore implements SessionStore {
  String? token;
  @override
  Future<String?> read() async => token;
  @override
  Future<void> write(String t) async => token = t;
  @override
  Future<void> clear() async => token = null;
}

class FakeApi implements OneApi {
  String? lastChallenge;
  String? lastProvider;
  String? lastInvite;
  Granted? grant = Granted(token: 'tok-1', expiresAt: DateTime.utc(2027, 1, 12));
  MeResult meResult = const MeResult.ok(Me(id: 'm1', name: 'Meena Test', email: 'meena@college.example.test'));
  String? exchangedVerifier;
  String? loggedOut;
  Map<String, String?>? reminded;
  bool remindOk = true;

  @override
  Uri startUrl({required String provider, required String challenge, required String state, String? invite}) {
    lastChallenge = challenge;
    lastProvider = provider;
    lastInvite = invite;
    return Uri.parse('https://one.example.test/api/mobile/auth/start?state=$state');
  }

  @override
  Future<Granted?> exchange({required String code, required String verifier}) async {
    exchangedVerifier = verifier;
    return code == 'good' ? grant : null;
  }

  @override
  Future<MeResult> me(String token) async => meResult;
  @override
  Future<void> logout(String token) async => loggedOut = token;
  @override
  Future<bool> remindMe({String? code, String? verifier, String? token}) async {
    reminded = {'code': code, 'verifier': verifier, 'token': token};
    return remindOk;
  }
}

/// Plays the server's last redirect: reads the app's own state out of the start URL and answers with [reply].
class FakeBrowser implements BrowserSignIn {
  FakeBrowser(this.reply);
  final Map<String, String> Function() reply;
  bool cancel = false;
  bool wrongState = false;
  @override
  Future<Uri?> run(Uri url) async {
    if (cancel) return null;
    final state = wrongState ? 'someone-elses-state-value' : url.queryParameters['state']!;
    return Uri(scheme: appScheme, host: 'auth', queryParameters: {...reply(), 'state': state});
  }
}

ProviderContainer make(FakeApi api, MemoryStore store, FakeBrowser browser) {
  final c = ProviderContainer(overrides: [
    apiProvider.overrideWithValue(api),
    sessionStoreProvider.overrideWithValue(store),
    browserProvider.overrideWithValue(browser),
  ]);
  addTearDown(c.dispose);
  return c;
}

