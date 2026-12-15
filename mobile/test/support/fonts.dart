import 'package:flutter/services.dart';

/// Tests normally draw with a square test font; load the real bundled fonts so widths and wrapping match the phone.
Future<void> loadAppFonts() async {
  Future<void> load(String family, List<String> files) async {
    final l = FontLoader(family);
    for (final f in files) {
      l.addFont(rootBundle.load('assets/fonts/$f'));
    }
    await l.load();
  }

  await load('Manrope', ['Manrope_400Regular.ttf', 'Manrope_500Medium.ttf', 'Manrope_600SemiBold.ttf', 'Manrope_700Bold.ttf']);

  // The phone's icon font ships with Flutter (uses-material-design); tests need it loaded too or icons draw as boxes.
  final icons = FontLoader('MaterialIcons')..addFont(rootBundle.load('fonts/MaterialIcons-Regular.otf'));
  await icons.load();
}
