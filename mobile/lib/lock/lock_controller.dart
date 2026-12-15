import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import 'device_auth.dart';
import 'lock_prefs.dart';

/// After this many wrong tries the student signs in with their account again (board M07, OQ-223, DC-281).
const maxLockTries = 5;

final lockPrefsStoreProvider = Provider<LockPrefsStore>((ref) => SharedLockPrefsStore());
final deviceAuthProvider = Provider<DeviceAuth>((ref) => LocalDeviceAuth());

class LockState {
  const LockState({this.loaded = false, this.prefs = const LockPrefs(), this.locked = false, this.failures = 0, this.setupProblem = false});
  final bool loaded;
  final LockPrefs prefs;
  final bool locked; // M07 is showing
  final int failures; // wrong tries since the last unlock
  final bool setupProblem; // "Turn on app lock" did not work (phone has nothing set up)

  bool get showFailure => failures > 0;
  bool get needsOffer => loaded && !prefs.enabled && !prefs.offered;

  LockState copyWith({bool? loaded, LockPrefs? prefs, bool? locked, int? failures, bool? setupProblem}) => LockState(
        loaded: loaded ?? this.loaded,
        prefs: prefs ?? this.prefs,
        locked: locked ?? this.locked,
        failures: failures ?? this.failures,
        setupProblem: setupProblem ?? this.setupProblem,
      );
}

final lockProvider = NotifierProvider<LockController, LockState>(LockController.new);

class LockController extends Notifier<LockState> {
  DateTime? _wentAway;
  bool _busy = false;

  @override
  LockState build() => const LockState();

  LockPrefsStore get _store => ref.read(lockPrefsStoreProvider);
  DeviceAuth get _device => ref.read(deviceAuthProvider);

  /// App start: a cold start always asks when the lock is on.
  Future<void> load() async {
    final prefs = await _store.read();
    state = LockState(loaded: true, prefs: prefs, locked: prefs.enabled);
  }

  void wentToBackground(DateTime now) => _wentAway = now;

  void cameBack(DateTime now) {
    final since = _wentAway;
    _wentAway = null;
    if (!state.prefs.enabled || since == null || _busy) return;
    if (now.difference(since) >= state.prefs.delay.after) state = state.copyWith(locked: true);
  }

  /// M07: [passcode] true is the "Use phone passcode" button.
  Future<void> unlock({required bool passcode}) async {
    if (_busy || !state.locked) return;
    _busy = true;
    try {
      final r = await _device.authenticate(biometricOnly: !passcode, reason: 'Open DOS Club One');
      switch (r) {
        case DeviceAuthResult.success:
          state = state.copyWith(locked: false, failures: 0);
        case DeviceAuthResult.canceled:
          break; // closed the phone's own prompt: not a wrong try
        case DeviceAuthResult.failed:
        case DeviceAuthResult.unavailable:
          final n = state.failures + 1;
          state = state.copyWith(failures: n);
          if (n >= maxLockTries) await signInWithAccount();
      }
    } finally {
      _busy = false;
    }
  }

  /// "Sign in with my account instead", and the fifth wrong try.
  Future<void> signInWithAccount() async {
    await reset();
    await ref.read(authProvider.notifier).signOut();
  }

  /// M06 "Turn on app lock". The phone is asked once so a lock that cannot work is never switched on.
  Future<void> turnOn(LockPrefs chosen) async {
    if (_busy || (!chosen.biometric && !chosen.passcode)) return;
    _busy = true;
    try {
      if (!await _device.isSupported()) {
        state = state.copyWith(setupProblem: true);
        return;
      }
      final r = await _device.authenticate(biometricOnly: !chosen.passcode, reason: 'Turn on the lock for DOS Club One');
      if (r == DeviceAuthResult.success) {
        final next = chosen.copyWith(enabled: true, offered: true);
        await _store.write(next);
        state = state.copyWith(prefs: next, locked: false, failures: 0, setupProblem: false);
      } else if (r == DeviceAuthResult.unavailable) {
        state = state.copyWith(setupProblem: true);
      }
    } finally {
      _busy = false;
    }
  }

  /// Settings (M32): switch the lock off. The choices stay saved for when it is switched on again.
  Future<void> turnOff() async {
    final next = state.prefs.copyWith(enabled: false);
    await _store.write(next);
    state = state.copyWith(prefs: next, locked: false, setupProblem: false);
  }

  /// Settings (M32): "Lock after".
  Future<void> setDelay(LockDelay delay) async {
    final next = state.prefs.copyWith(delay: delay);
    await _store.write(next);
    state = state.copyWith(prefs: next);
  }

  /// M06 "Not now" (and the back arrow): remembered, so the offer does not return on every start.
  Future<void> notNow() async {
    final next = state.prefs.copyWith(offered: true);
    await _store.write(next);
    state = state.copyWith(prefs: next, setupProblem: false);
  }

  /// Settings (M32) "Clear saved data on this phone": back to the factory choices, lock off, still signed in.
  /// The offer (M06) is not shown again straight away: the student has just seen the lock choices here.
  Future<void> clearChoices() async {
    await _store.clear();
    const next = LockPrefs(offered: true);
    await _store.write(next);
    state = const LockState(loaded: true, prefs: next);
  }

  /// Signing out or being signed out (DC-349): the lock choice stays on this phone, so signing in again does not ask for it again.
  /// The screen is not locked while signed out; a cold start asks again.
  void signedOut() => state = state.copyWith(locked: false, setupProblem: false);

  /// "Sign in with my account instead" and the fifth wrong try: the lock is forgotten, the next sign-in starts without one.
  Future<void> reset() async {
    await _store.clear();
    state = const LockState(loaded: true);
  }
}
