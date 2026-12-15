import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Whether the intro slides (DC-348) have been shown on this phone. null while it is being read.
/// Kept on the phone only, like the theme choice.
final introSeenProvider = NotifierProvider<IntroSeen, bool?>(IntroSeen.new);

class IntroSeen extends Notifier<bool?> {
  static const _key = 'intro.seen';

  @override
  bool? build() {
    _load();
    return null;
  }

  Future<void> _load() async {
    final p = await SharedPreferences.getInstance();
    state = p.getBool(_key) ?? false;
  }

  Future<void> markSeen() async {
    state = true;
    final p = await SharedPreferences.getInstance();
    await p.setBool(_key, true);
  }
}
