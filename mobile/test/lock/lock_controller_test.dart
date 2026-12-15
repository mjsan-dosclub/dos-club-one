import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/lock/device_auth.dart';
import 'package:one/lock/lock_controller.dart';
import 'package:one/lock/lock_prefs.dart';

import '../support/fakes.dart';

void main() {
  late FakeApi api;
  late MemoryStore session;
  late MemoryLockStore store;
  late FakeDeviceAuth device;

  ProviderContainer build({LockPrefs prefs = const LockPrefs(enabled: true, offered: true)}) {
    api = FakeApi();
    session = MemoryStore()..token = 'tok-1';
    store = MemoryLockStore(prefs);
    device = FakeDeviceAuth();
    final c = ProviderContainer(overrides: [
      apiProvider.overrideWithValue(api),
      sessionStoreProvider.overrideWithValue(session),
      browserProvider.overrideWithValue(FakeBrowser(() => {})),
      lockPrefsStoreProvider.overrideWithValue(store),
      deviceAuthProvider.overrideWithValue(device),
    ]);
    addTearDown(c.dispose);
    return c;
  }

  final t0 = DateTime.utc(2026, 12, 13, 10);

  group('signing out keeps the lock choice (DC-349)', () {
    test('after sign out and sign in again the lock is still on and M06 is not offered again', () async {
      final c = build();
      final lock = c.read(lockProvider.notifier);
      await lock.load();
      await lock.unlock(passcode: false);
      lock.signedOut();
      expect(c.read(lockProvider).locked, isFalse);
      expect(c.read(lockProvider).prefs.enabled, isTrue);
      expect(store.prefs.enabled, isTrue);
      expect(c.read(lockProvider).needsOffer, isFalse);
    });

    test('"Sign in with my account instead" still forgets the lock', () async {
      final c = build();
      final lock = c.read(lockProvider.notifier);
      await lock.load();
      await lock.signInWithAccount();
      expect(store.prefs.enabled, isFalse);
    });
  });

  group('when the app locks (OQ-223: right away, 1 minute, 5 minutes; board default 1 minute)', () {
    test('a cold start is locked when the lock is on, open when it is off', () async {
      final on = build();
      await on.read(lockProvider.notifier).load();
      expect(on.read(lockProvider).locked, isTrue);
      final off = build(prefs: const LockPrefs());
      await off.read(lockProvider.notifier).load();
      expect(off.read(lockProvider).locked, isFalse);
      expect(off.read(lockProvider).needsOffer, isTrue); // M06 is offered once
    });

    test('default delay is 1 minute: 59 seconds away stays open, 60 seconds locks', () async {
      final c = build();
      final lock = c.read(lockProvider.notifier);
      await lock.load();
      await lock.unlock(passcode: false);
      expect(c.read(lockProvider).locked, isFalse);
      lock.wentToBackground(t0);
      lock.cameBack(t0.add(const Duration(seconds: 59)));
      expect(c.read(lockProvider).locked, isFalse);
      lock.wentToBackground(t0);
      lock.cameBack(t0.add(const Duration(seconds: 60)));
      expect(c.read(lockProvider).locked, isTrue);
    });

    test('right away locks on any return; 5 minutes waits five minutes', () async {
      for (final (delay, secs, locked) in [(LockDelay.immediately, 1, true), (LockDelay.fiveMinutes, 299, false), (LockDelay.fiveMinutes, 300, true)]) {
        final c = build(prefs: LockPrefs(enabled: true, offered: true, delay: delay));
        final lock = c.read(lockProvider.notifier);
        await lock.load();
        await lock.unlock(passcode: false);
        lock.wentToBackground(t0);
        lock.cameBack(t0.add(Duration(seconds: secs)));
        expect(c.read(lockProvider).locked, locked, reason: '$delay after $secs s');
      }
    });

    test('with the lock off nothing ever locks', () async {
      final c = build(prefs: const LockPrefs(offered: true));
      final lock = c.read(lockProvider.notifier);
      await lock.load();
      lock.wentToBackground(t0);
      lock.cameBack(t0.add(const Duration(hours: 5)));
      expect(c.read(lockProvider).locked, isFalse);
    });
  });

  group('unlocking', () {
    test('fingerprint asks the phone for biometrics only; the passcode button lets the phone offer its passcode', () async {
      final c = build();
      final lock = c.read(lockProvider.notifier);
      await lock.load();
      await lock.unlock(passcode: false);
      expect(device.asked, [true]);
      lock.wentToBackground(t0);
      lock.cameBack(t0.add(const Duration(minutes: 2)));
      await lock.unlock(passcode: true);
      expect(device.asked, [true, false]);
      expect(c.read(lockProvider).locked, isFalse);
    });

    test('closing the phone prompt is not a wrong try; five wrong tries sign the student out and clear the lock', () async {
      final c = build();
      c.read(authProvider.notifier); // starts signed in below
      await c.read(authProvider.notifier).restore();
      final lock = c.read(lockProvider.notifier);
      await lock.load();
      device.answers.add(DeviceAuthResult.canceled);
      await lock.unlock(passcode: false);
      expect(c.read(lockProvider).failures, 0);
      for (var i = 1; i < maxLockTries; i++) {
        device.answers.add(DeviceAuthResult.failed);
        await lock.unlock(passcode: false);
        expect(c.read(lockProvider).failures, i);
        expect(c.read(lockProvider).showFailure, isTrue);
        expect(c.read(authProvider).status, AuthStatus.signedIn);
      }
      device.answers.add(DeviceAuthResult.failed);
      await lock.unlock(passcode: false);
      expect(c.read(authProvider).status, AuthStatus.signedOut);
      expect(session.token, isNull);
      expect(api.loggedOut, 'tok-1');
      expect(store.cleared, isTrue);
      expect(c.read(lockProvider).prefs.enabled, isFalse);
    });

    test('a good try after a wrong one resets the count', () async {
      final c = build();
      final lock = c.read(lockProvider.notifier);
      await lock.load();
      device.answers.add(DeviceAuthResult.failed);
      await lock.unlock(passcode: false);
      expect(c.read(lockProvider).failures, 1);
      await lock.unlock(passcode: false);
      expect(c.read(lockProvider).failures, 0);
      expect(c.read(lockProvider).locked, isFalse);
    });

    test('"Sign in with my account instead" signs out and clears the lock', () async {
      final c = build();
      await c.read(authProvider.notifier).restore();
      await c.read(lockProvider.notifier).load();
      await c.read(lockProvider.notifier).signInWithAccount();
      expect(c.read(authProvider).status, AuthStatus.signedOut);
      expect(store.cleared, isTrue);
    });
  });

  group('turning it on (M06)', () {
    test('the phone is asked once; a good answer saves the choices and the lock stays open now', () async {
      final c = build(prefs: const LockPrefs());
      final lock = c.read(lockProvider.notifier);
      await lock.load();
      await lock.turnOn(const LockPrefs(biometric: true, passcode: false, delay: LockDelay.fiveMinutes));
      final s = c.read(lockProvider);
      expect(s.prefs.enabled, isTrue);
      expect(s.locked, isFalse);
      expect(s.prefs.delay, LockDelay.fiveMinutes);
      expect(store.prefs.passcode, isFalse);
      expect(device.asked, [true]); // passcode off: biometrics only
    });

    test('a phone with nothing set up does not switch the lock on', () async {
      final c = build(prefs: const LockPrefs());
      final lock = c.read(lockProvider.notifier);
      await lock.load();
      device.supported = false;
      await lock.turnOn(const LockPrefs());
      expect(c.read(lockProvider).prefs.enabled, isFalse);
      expect(c.read(lockProvider).setupProblem, isTrue);
      expect(store.prefs.enabled, isFalse);
    });

    test('with both switches off there is nothing to unlock with, so nothing is turned on', () async {
      final c = build(prefs: const LockPrefs());
      await c.read(lockProvider.notifier).load();
      await c.read(lockProvider.notifier).turnOn(const LockPrefs(biometric: false, passcode: false));
      expect(c.read(lockProvider).prefs.enabled, isFalse);
      expect(device.asked, isEmpty);
    });

    test('"Not now" is remembered so M06 does not return on every start', () async {
      final c = build(prefs: const LockPrefs());
      final lock = c.read(lockProvider.notifier);
      await lock.load();
      expect(c.read(lockProvider).needsOffer, isTrue);
      await lock.notNow();
      expect(c.read(lockProvider).needsOffer, isFalse);
      expect(store.prefs.offered, isTrue);
      expect(store.prefs.enabled, isFalse);
    });
  });
}
