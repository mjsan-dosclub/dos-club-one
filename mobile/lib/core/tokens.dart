import 'package:material_ui/material_ui.dart';

/// Colours copied from the canvas: light = DESIGN-SPEC, dark = board M38 (DC-263).
/// Components read these through `OneColors.of(context)`; no literal colours in screens.
@immutable
class OneColors extends ThemeExtension<OneColors> {
  const OneColors({
    required this.bg,
    required this.card,
    required this.border,
    required this.ink,
    required this.muted,
    required this.green,
    required this.greenFill,
    required this.greenWash,
    required this.blue,
    required this.blueWash,
    required this.amber,
    required this.amberWash,
    required this.red,
    required this.redWash,
    required this.track,
    required this.switchOff,
    required this.checkBorder,
    required this.dropFill,
  });

  final Color bg, card, border, ink, muted;
  final Color green, greenFill, greenWash;
  final Color blue, blueWash;
  final Color amber, amberWash;
  final Color red, redWash;
  final Color track;
  final Color checkBorder; // empty check box border (board M30 #B8C7CF; dark value is not on a board, OQ-282)
  final Color dropFill; // ID card drop zone (board M26 #F6FBF6; dark value is not on a board, OQ-296)
  final Color switchOff; // off state of the switch (DESIGN-SPEC #C9D6DD; dark value is not on a board, OQ-260)

  // Sign in with Apple button (DC-372): Apple allows black or white.
  static const appleInk = Color(0xFF000000);
  static const appleOn = Color(0xFFFFFFFF);

  static const light = OneColors(
    bg: Color(0xFFF4F7F9),
    card: Color(0xFFFFFFFF),
    border: Color(0xFFDCE5EA),
    ink: Color(0xFF10222B),
    muted: Color(0xFF5B6F7A),
    green: Color(0xFF2A7B30),
    greenFill: Color(0xFF2A7B30),
    greenWash: Color(0xFFE6F3E7),
    blue: Color(0xFF11749A),
    blueWash: Color(0xFFE3F3FA),
    amber: Color(0xFF946219),
    amberWash: Color(0xFFFBF1DD),
    red: Color(0xFFC0392B),
    redWash: Color(0xFFFBE9E7),
    track: Color(0xFFEAF0F3),
    switchOff: Color(0xFFC9D6DD),
    checkBorder: Color(0xFFB8C7CF),
    dropFill: Color(0xFFF6FBF6),
  );

  static const dark = OneColors(
    bg: Color(0xFF0E1A21),
    card: Color(0xFF162630),
    border: Color(0xFF2A3F4B),
    ink: Color(0xFFE8F0F4),
    muted: Color(0xFF9DB1BC),
    green: Color(0xFF5FCB66),
    greenFill: Color(0xFF27792E),
    greenWash: Color(0xFF173A22),
    blue: Color(0xFF4DB8E0),
    blueWash: Color(0xFF123446),
    amber: Color(0xFFE0A640),
    amberWash: Color(0xFF3A2D12),
    red: Color(0xFFFF8A7C),
    redWash: Color(0xFF3D1A16),
    track: Color(0xFF263A46),
    switchOff: Color(0xFF4A6372),
    checkBorder: Color(0xFF4A6372),
    dropFill: Color(0xFF162630),
  );

  static OneColors of(BuildContext context) => Theme.of(context).extension<OneColors>()!;

  @override
  OneColors copyWith() => this;

  @override
  OneColors lerp(ThemeExtension<OneColors>? other, double t) {
    if (other is! OneColors) return this;
    Color l(Color a, Color b) => Color.lerp(a, b, t)!;
    return OneColors(
      bg: l(bg, other.bg),
      card: l(card, other.card),
      border: l(border, other.border),
      ink: l(ink, other.ink),
      muted: l(muted, other.muted),
      green: l(green, other.green),
      greenFill: l(greenFill, other.greenFill),
      greenWash: l(greenWash, other.greenWash),
      blue: l(blue, other.blue),
      blueWash: l(blueWash, other.blueWash),
      amber: l(amber, other.amber),
      amberWash: l(amberWash, other.amberWash),
      red: l(red, other.red),
      redWash: l(redWash, other.redWash),
      track: l(track, other.track),
      switchOff: l(switchOff, other.switchOff),
      checkBorder: l(checkBorder, other.checkBorder),
      dropFill: l(dropFill, other.dropFill),
    );
  }
}

/// Splash colours (DC-348). The dark splash is the owner's picture; values measured from it. The light splash uses OneColors.
class SplashColors {
  static const darkBg = Color(0xFF080F12);
  static const darkTitle = Color(0xFFF4F8F8);
  static const darkSub = Color(0xFFAABCC2);
  static const darkLine = Color(0xFF79C8AF);
}
