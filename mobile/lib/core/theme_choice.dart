import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Settings (board M32 Theme, M37): Light, Dark or Match my phone. Kept on the phone only (DC-292).
/// null is "Match my phone"; the app then follows the phone's own setting.
final themeChoiceProvider = NotifierProvider<ThemeChoice, ThemeMode?>(ThemeChoice.new);

class ThemeChoice extends Notifier<ThemeMode?> {
  static const _key = 'theme.mode';

  @override
  ThemeMode? build() {
    _load();
    return null;
  }

  Future<void> _load() async {
    final p = await SharedPreferences.getInstance();
    final name = p.getString(_key);
    final saved = ThemeMode.values.where((m) => m.name == name && m != ThemeMode.system).firstOrNull;
    if (saved != null) state = saved;
  }

  /// Match my phone, then Light, then Dark, then back.
  Future<void> next() async {
    final order = <ThemeMode?>[null, ThemeMode.light, ThemeMode.dark];
    final to = order[(order.indexOf(state) + 1) % order.length];
    state = to;
    final p = await SharedPreferences.getInstance();
    if (to == null) {
      await p.remove(_key);
    } else {
      await p.setString(_key, to.name);
    }
  }

  static String label(ThemeMode? m) => switch (m) { ThemeMode.light => 'Light', ThemeMode.dark => 'Dark', _ => 'Match my phone' };
}

/// The app version shown in Settings (board M32 About). Tests replace it.
final appVersionProvider = FutureProvider<String>((ref) async => (await PackageInfo.fromPlatform()).version);
