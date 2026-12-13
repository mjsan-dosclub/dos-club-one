import 'package:material_ui/material_ui.dart';

import 'tokens.dart';

const bodyFont = 'Space Grotesk';
const monoFont = 'JetBrains Mono';

/// Light and dark theme (DC-263). Everything reads colours from [OneColors]; the Material scheme only fills the gaps.
ThemeData oneTheme(Brightness b) {
  final c = b == Brightness.light ? OneColors.light : OneColors.dark;
  return ThemeData(
    useMaterial3: true,
    brightness: b,
    fontFamily: bodyFont,
    scaffoldBackgroundColor: c.bg,
    canvasColor: c.bg,
    colorScheme: ColorScheme.fromSeed(seedColor: c.green, brightness: b).copyWith(
      surface: c.card,
      onSurface: c.ink,
      primary: c.greenFill,
      onPrimary: const Color(0xFFFFFFFF),
      error: c.red,
      outline: c.border,
    ),
    textTheme: const TextTheme().apply(fontFamily: bodyFont, bodyColor: c.ink, displayColor: c.ink),
    extensions: [c],
  );
}
