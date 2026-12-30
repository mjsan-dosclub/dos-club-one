import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'auth_models.dart';
import 'apple_sign_in.dart';
import 'browser_sign_in.dart';
import 'one_api.dart';
import 'pkce.dart';
import 'session_store.dart';

enum AuthStatus {
  starting, // M36 loading
  offline, // M36 no connection
  signedOut, // Main
  signedIn, // Home
  takeover, // M05 asks first: another device is signed in
  replaced, // M05 "signed in elsewhere"
  blocked, // M04
}

/// What M04 shows. `chapter` and `at` come from the server; the email address never travels to the app.
enum BlockedReason { notEnrolled, inviteMismatch, deactivated, conflict, chapterNotStarted, chapterExpired, chapterSuspended, other }

class AuthState {
  const AuthState(this.status, {this.me, this.reason, this.chapter, this.at, this.firstTime = false, this.takeoverCode, this.device, this.lastActive, this.problem, this.reminderCode, this.reminderSaved = false});
  final AuthStatus status;
  final Me? me;
  final BlockedReason? reason;
  final String? chapter;
  final String? at;
  final bool firstTime;
  final String? takeoverCode;
  final String? device; // M05: "Chrome on Windows"
  final String? lastActive; // M05: ISO time the other device was last used
  final String? reminderCode; // one-purpose code for "Remind me by email" (chapter not started)
  final bool reminderSaved;
  final String? problem; // a short notice on the sign-in screen, for example when the link back was not understood
}

final apiProvider = Provider<OneApi>((ref) => throw UnimplementedError('apiProvider is set in main.dart'));
final sessionStoreProvider = Provider<SessionStore>((ref) => SecureSessionStore());
final browserProvider = Provider<BrowserSignIn>((ref) => SystemBrowserSignIn());
final appleSignInProvider = Provider<AppleSignIn>((ref) => SystemAppleSignIn());

final authProvider = NotifierProvider<AuthController, AuthState>(AuthController.new);

class AuthController extends Notifier<AuthState> {
  String? _verifier; // kept only while a sign-in is open, and for "Continue here"

  @override
  AuthState build() => const AuthState(AuthStatus.starting);

  OneApi get _api => ref.read(apiProvider);
  SessionStore get _store => ref.read(sessionStoreProvider);

  /// Called once when the app starts (M35 then M36): reads the saved token and asks the server who it is.
  Future<void> restore() async {
    state = const AuthState(AuthStatus.starting);
    final token = await _store.read();
    if (token == null) {
      state = const AuthState(AuthStatus.signedOut);
      return;
    }
    await _applyMe(token);
  }

  Future<void> _applyMe(String token) async {
    final r = await _api.me(token);
    if (r.me != null) {
      state = AuthState(AuthStatus.signedIn, me: r.me);
      return;
    }
    switch (r.failure!) {
      case MeFailure.offline:
        state = const AuthState(AuthStatus.offline);
      case MeFailure.replaced:
        await _store.clear();
        state = AuthState(AuthStatus.replaced, at: r.at);
      case MeFailure.chapterNotStarted:
        state = AuthState(AuthStatus.blocked, reason: BlockedReason.chapterNotStarted, chapter: r.chapter, at: r.at); // the session is kept (server rule)
      case MeFailure.chapterExpired:
        await _store.clear(); // DC-371: an expired member is signed out
        state = AuthState(AuthStatus.blocked, reason: BlockedReason.chapterExpired, chapter: r.chapter, at: r.at);
      case MeFailure.chapterSuspended:
        state = AuthState(AuthStatus.blocked, reason: BlockedReason.chapterSuspended, chapter: r.chapter, at: r.at);
      case MeFailure.invalid:
        await _store.clear();
        state = const AuthState(AuthStatus.signedOut);
    }
  }

  /// [provider] is google, microsoft, github or apple. [invite] is the token from an invitation link (M02).
  Future<void> signIn(String provider, {String? invite}) async {
    final verifier = newPkceVerifier();
    final challenge = pkceChallenge(verifier);
    final Map<String, String> q;
    if (provider == 'apple') {
      // DC-372: no browser. Apple's sheet gives a signed token; the server answers in the same words as the browser sign-in.
      final token = await ref.read(appleSignInProvider).identityToken(challenge);
      if (token == null) return; // closed without finishing
      final reply = await _api.apple(identityToken: token, challenge: challenge, invite: invite);
      if (reply == null) {
        state = const AuthState(AuthStatus.signedOut, problem: 'sign_in_failed');
        return;
      }
      q = reply;
    } else {
      final expectedState = newState();
      final url = _api.startUrl(provider: provider, challenge: challenge, state: expectedState, invite: invite);
      final back = await ref.read(browserProvider).run(url);
      if (back == null) return; // closed without finishing: stay on the sign-in screen
      if (back.queryParameters['state'] != expectedState) {
        state = const AuthState(AuthStatus.signedOut, problem: 'sign_in_failed');
        return;
      }
      q = back.queryParameters;
    }
    final status = SignInStatus.parse(q['status']);
    switch (status) {
      case SignInStatus.ok:
      case SignInStatus.firstTime:
        await _finish(q['code'], verifier, firstTime: status == SignInStatus.firstTime);
      case SignInStatus.otherDevice:
        _verifier = verifier;
        state = AuthState(AuthStatus.takeover, takeoverCode: q['code'], device: q['device'], lastActive: q['last']);
      case SignInStatus.notEnrolled:
        state = const AuthState(AuthStatus.blocked, reason: BlockedReason.notEnrolled);
      case SignInStatus.inviteMismatch:
        // On the seat-invite screen (M02) the notice sits on that screen; otherwise it is the M04 card.
        state = invite != null ? const AuthState(AuthStatus.signedOut, problem: 'invite_mismatch') : const AuthState(AuthStatus.blocked, reason: BlockedReason.inviteMismatch);
      case SignInStatus.deactivated:
        state = AuthState(AuthStatus.blocked, reason: BlockedReason.deactivated, at: q['at']);
      case SignInStatus.conflict:
        state = const AuthState(AuthStatus.blocked, reason: BlockedReason.conflict);
      case SignInStatus.chapterNotStarted:
        _verifier = verifier;
        state = AuthState(AuthStatus.blocked, reason: BlockedReason.chapterNotStarted, chapter: q['chapter'], at: q['at'], reminderCode: q['code']);
      case SignInStatus.chapterExpired:
        state = AuthState(AuthStatus.blocked, reason: BlockedReason.chapterExpired, chapter: q['chapter'], at: q['at']);
      case SignInStatus.chapterSuspended:
        state = AuthState(AuthStatus.blocked, reason: BlockedReason.chapterSuspended, chapter: q['chapter'], at: q['at']);
      case SignInStatus.error:
        state = const AuthState(AuthStatus.signedOut, problem: 'sign_in_failed');
    }
  }

  Future<void> _finish(String? code, String verifier, {required bool firstTime}) async {
    final granted = code == null ? null : await _api.exchange(code: code, verifier: verifier);
    if (granted == null) {
      state = const AuthState(AuthStatus.signedOut, problem: 'sign_in_failed');
      return;
    }
    await _store.write(granted.token);
    final r = await _api.me(granted.token);
    if (r.failure == MeFailure.chapterExpired) {
      await _store.clear();
      state = AuthState(AuthStatus.blocked, reason: BlockedReason.chapterExpired, chapter: r.chapter, at: r.at);
      return;
    }
    state = r.me != null ? AuthState(AuthStatus.signedIn, me: r.me, firstTime: firstTime) : const AuthState(AuthStatus.signedOut, problem: 'sign_in_failed');
  }

  /// Chapter-not-active card: "Remind me by email". The server emails the student once the chapter starts.
  Future<void> remindMe() async {
    final s = state;
    if (s.reason != BlockedReason.chapterNotStarted || s.reminderSaved) return;
    final token = s.reminderCode == null ? await _store.read() : null;
    final ok = await _api.remindMe(code: s.reminderCode, verifier: s.reminderCode == null ? null : _verifier, token: token);
    if (!ok) return;
    state = AuthState(AuthStatus.blocked, reason: s.reason, chapter: s.chapter, at: s.at, reminderCode: s.reminderCode, reminderSaved: true);
  }

  /// M05 "Continue here": ends the other device and opens this one.
  Future<void> continueHere() async {
    final code = state.takeoverCode;
    final verifier = _verifier;
    if (state.status != AuthStatus.takeover || code == null || verifier == null) return;
    _verifier = null;
    await _finish(code, verifier, firstTime: false);
  }

  void cancelTakeover() {
    _verifier = null;
    state = const AuthState(AuthStatus.signedOut);
  }

  /// "Sign in again" on M05 and "Back to sign in" on M04.
  void backToSignIn() => state = const AuthState(AuthStatus.signedOut);

  /// The first-time registration (M03) is saved: the student goes on to the app.
  void registrationDone() {
    if (state.status == AuthStatus.signedIn && state.firstTime) state = AuthState(AuthStatus.signedIn, me: state.me);
  }

  Future<void> signOut() async {
    final token = await _store.read();
    await _store.clear();
    if (token != null) await _api.logout(token);
    state = const AuthState(AuthStatus.signedOut);
  }
}
