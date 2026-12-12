import 'package:shared_preferences/shared_preferences.dart';

/// "Lock the app after" (board M06). Right away, 1 minute, 5 minutes; the board default is 1 minute (OQ-223, DC-281).
enum LockDelay {
  immediately('Right away', Duration.zero),
  oneMinute('1 minute away', Duration(minutes: 1)),
  fiveMinutes('5 minutes away', Duration(minutes: 5));

  const LockDelay(this.label, this.after);
  final String label;
  final Duration after;
}

/// What the student chose on M06. Kept on the phone only; it never goes to the server.
class LockPrefs {
  const LockPrefs({this.enabled = false, this.offered = false, this.biometric = true, this.passcode = true, this.delay = LockDelay.oneMinute});
  final bool enabled; // "Turn on app lock" was pressed and worked
  final bool offered; // M06 has been shown once (so "Not now" is remembered)
  final bool biometric; // "Unlock with fingerprint or face"
  final bool passcode; // "Use my phone passcode if it does not work"
  final LockDelay delay;

  LockPrefs copyWith({bool? enabled, bool? offered, bool? biometric, bool? passcode, LockDelay? delay}) => LockPrefs(
        enabled: enabled ?? this.enabled,
        offered: offered ?? this.offered,
        biometric: biometric ?? this.biometric,
        passcode: passcode ?? this.passcode,
        delay: delay ?? this.delay,
      );
}

abstract class LockPrefsStore {
  Future<LockPrefs> read();
  Future<void> write(LockPrefs prefs);
  Future<void> clear();
}

class SharedLockPrefsStore implements LockPrefsStore {
  static const _keys = ['lock.enabled', 'lock.offered', 'lock.biometric', 'lock.passcode', 'lock.delay'];

  @override
  Future<LockPrefs> read() async {
    final p = await SharedPreferences.getInstance();
    final delay = p.getString('lock.delay');
    return LockPrefs(
      enabled: p.getBool('lock.enabled') ?? false,
      offered: p.getBool('lock.offered') ?? false,
      biometric: p.getBool('lock.biometric') ?? true,
      passcode: p.getBool('lock.passcode') ?? true,
      delay: LockDelay.values.where((d) => d.name == delay).firstOrNull ?? LockDelay.oneMinute,
    );
  }

  @override
  Future<void> write(LockPrefs v) async {
    final p = await SharedPreferences.getInstance();
    await p.setBool('lock.enabled', v.enabled);
    await p.setBool('lock.offered', v.offered);
    await p.setBool('lock.biometric', v.biometric);
    await p.setBool('lock.passcode', v.passcode);
    await p.setString('lock.delay', v.delay.name);
  }

  @override
  Future<void> clear() async {
    final p = await SharedPreferences.getInstance();
    for (final k in _keys) {
      await p.remove(k);
    }
  }
}
