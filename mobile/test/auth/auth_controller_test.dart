import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/auth_models.dart';
import 'package:one/auth/browser_sign_in.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/auth/pkce.dart';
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

void main() {
  late FakeApi api;
  late MemoryStore store;
  setUp(() {
    api = FakeApi();
    store = MemoryStore();
  });

  group('start of the app (M35, M36)', () {
    test('no saved token goes to sign-in', () async {
      final c = make(api, store, FakeBrowser(() => {}));
      await c.read(authProvider.notifier).restore();
      expect(c.read(authProvider).status, AuthStatus.signedOut);
    });

    test('a saved token that the server accepts goes to Home', () async {
      store.token = 'tok-1';
      final c = make(api, store, FakeBrowser(() => {}));
      await c.read(authProvider.notifier).restore();
      expect(c.read(authProvider).status, AuthStatus.signedIn);
      expect(c.read(authProvider).me!.name, 'Meena Test');
    });

    test('no connection shows the offline card and keeps the token', () async {
      store.token = 'tok-1';
      api.meResult = const MeResult.failed(MeFailure.offline);
      final c = make(api, store, FakeBrowser(() => {}));
      await c.read(authProvider.notifier).restore();
      expect(c.read(authProvider).status, AuthStatus.offline);
      expect(store.token, 'tok-1');
    });

    test('a token the server no longer knows is dropped', () async {
      store.token = 'old';
      api.meResult = const MeResult.failed(MeFailure.invalid);
      final c = make(api, store, FakeBrowser(() => {}));
      await c.read(authProvider.notifier).restore();
      expect(c.read(authProvider).status, AuthStatus.signedOut);
      expect(store.token, isNull);
    });

    test('signed in on another device (M05) drops the token and keeps the time', () async {
      store.token = 'old';
      api.meResult = const MeResult.failed(MeFailure.replaced, at: '2026-12-13T10:00:00.000Z');
      final c = make(api, store, FakeBrowser(() => {}));
      await c.read(authProvider.notifier).restore();
      expect(c.read(authProvider).status, AuthStatus.replaced);
      expect(c.read(authProvider).at, '2026-12-13T10:00:00.000Z');
      expect(store.token, isNull);
    });

    test('a chapter that has not started (M04) keeps the token, so it works when the chapter does', () async {
      store.token = 'tok-1';
      api.meResult = const MeResult.failed(MeFailure.chapterNotStarted, chapter: 'Sample College', at: '2027-01-05');
      final c = make(api, store, FakeBrowser(() => {}));
      await c.read(authProvider.notifier).restore();
      final s = c.read(authProvider);
      expect(s.status, AuthStatus.blocked);
      expect(s.reason, BlockedReason.chapterNotStarted);
      expect(s.chapter, 'Sample College');
      expect(store.token, 'tok-1');
    });
  });

  group('sign-in through the system browser', () {
    test('ok: swaps the code with the matching verifier, saves the token, lands on Home', () async {
      final c = make(api, store, FakeBrowser(() => {'status': 'ok', 'code': 'good'}));
      await c.read(authProvider.notifier).signIn('google');
      expect(c.read(authProvider).status, AuthStatus.signedIn);
      expect(store.token, 'tok-1');
      expect(api.lastProvider, 'google');
      expect(pkceChallenge(api.exchangedVerifier!), api.lastChallenge); // the verifier belongs to the challenge the server saw
    });

    test('first_time: signed in, flagged so registration can follow (M03)', () async {
      final c = make(api, store, FakeBrowser(() => {'status': 'first_time', 'code': 'good'}));
      await c.read(authProvider.notifier).signIn('github');
      expect(c.read(authProvider).firstTime, isTrue);
    });

    test('the invite token is passed on to the server', () async {
      final c = make(api, store, FakeBrowser(() => {'status': 'ok', 'code': 'good'}));
      await c.read(authProvider.notifier).signIn('microsoft', invite: 'abc123');
      expect(api.lastInvite, 'abc123');
    });

    test('closing the browser changes nothing', () async {
      final b = FakeBrowser(() => {})..cancel = true;
      final c = make(api, store, b);
      await c.read(authProvider.notifier).restore();
      await c.read(authProvider.notifier).signIn('google');
      expect(c.read(authProvider).status, AuthStatus.signedOut);
      expect(store.token, isNull);
    });

    test('a link with someone else\'s state is refused and nothing is saved', () async {
      final b = FakeBrowser(() => {'status': 'ok', 'code': 'good'})..wrongState = true;
      final c = make(api, store, b);
      await c.read(authProvider.notifier).signIn('google');
      expect(c.read(authProvider).status, AuthStatus.signedOut);
      expect(c.read(authProvider).problem, 'sign_in_failed');
      expect(store.token, isNull);
    });

    test('a code the server refuses gives a notice, not a session', () async {
      final c = make(api, store, FakeBrowser(() => {'status': 'ok', 'code': 'bad'}));
      await c.read(authProvider.notifier).signIn('google');
      expect(c.read(authProvider).problem, 'sign_in_failed');
      expect(store.token, isNull);
    });

    for (final e in {
      'not_enrolled': BlockedReason.notEnrolled,
      'invite_mismatch': BlockedReason.inviteMismatch,
      'deactivated': BlockedReason.deactivated,
      'conflict': BlockedReason.conflict,
      'chapter_expired': BlockedReason.chapterExpired,
      'chapter_suspended': BlockedReason.chapterSuspended,
    }.entries) {
      test('${e.key} shows the blocked screen (M04) and saves nothing', () async {
        final c = make(api, store, FakeBrowser(() => {'status': e.key, 'chapter': 'Sample College'}));
        await c.read(authProvider.notifier).signIn('google');
        expect(c.read(authProvider).status, AuthStatus.blocked);
        expect(c.read(authProvider).reason, e.value);
        expect(store.token, isNull);
      });
    }
  });

  group('another device is signed in (M05)', () {
    test('the app asks first and nothing is saved until Continue here', () async {
      final c = make(api, store, FakeBrowser(() => {'status': 'other_device', 'code': 'good'}));
      await c.read(authProvider.notifier).signIn('google');
      expect(c.read(authProvider).status, AuthStatus.takeover);
      expect(store.token, isNull);
      await c.read(authProvider.notifier).continueHere();
      expect(c.read(authProvider).status, AuthStatus.signedIn);
      expect(store.token, 'tok-1');
      expect(pkceChallenge(api.exchangedVerifier!), api.lastChallenge);
    });

    test('Cancel goes back to sign-in and the code is dropped', () async {
      final c = make(api, store, FakeBrowser(() => {'status': 'other_device', 'code': 'good'}));
      await c.read(authProvider.notifier).signIn('google');
      c.read(authProvider.notifier).cancelTakeover();
      expect(c.read(authProvider).status, AuthStatus.signedOut);
      await c.read(authProvider.notifier).continueHere();
      expect(c.read(authProvider).status, AuthStatus.signedOut); // nothing to continue
    });
  });

  test('sign out clears the phone and tells the server', () async {
    store.token = 'tok-1';
    final c = make(api, store, FakeBrowser(() => {}));
    await c.read(authProvider.notifier).restore();
    await c.read(authProvider.notifier).signOut();
    expect(store.token, isNull);
    expect(api.loggedOut, 'tok-1');
    expect(c.read(authProvider).status, AuthStatus.signedOut);
  });
}
