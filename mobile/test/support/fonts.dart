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

  await load('Space Grotesk', ['SpaceGrotesk_400Regular.ttf', 'SpaceGrotesk_500Medium.ttf', 'SpaceGrotesk_600SemiBold.ttf', 'SpaceGrotesk_700Bold.ttf']);
  await load('JetBrains Mono', ['JetBrainsMono_400Regular.ttf', 'JetBrainsMono_500Medium.ttf']);

  // The phone's icon font ships with Flutter (uses-material-design); tests need it loaded too or icons draw as boxes.
  final icons = FontLoader('MaterialIcons')..addFont(rootBundle.load('fonts/MaterialIcons-Regular.otf'));
  await icons.load();
}
