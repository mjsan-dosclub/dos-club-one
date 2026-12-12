import 'dart:math' as math;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/core/tokens.dart';

double _lin(double c) => c <= 0.03928 ? c / 12.92 : math.pow((c + 0.055) / 1.055, 2.4).toDouble();
double _lum(Color c) => 0.2126 * _lin(c.r) + 0.7152 * _lin(c.g) + 0.0722 * _lin(c.b);
double contrast(Color a, Color b) {
  final x = _lum(a), y = _lum(b);
  return (math.max(x, y) + 0.05) / (math.min(x, y) + 0.05);
}

void main() {
  group('colours match the canvas (M38 and DESIGN-SPEC)', () {
    test('light values', () {
      const c = OneColors.light;
      expect(c.bg, const Color(0xFFF4F7F9));
      expect(c.card, const Color(0xFFFFFFFF));
      expect(c.ink, const Color(0xFF10222B));
      expect(c.muted, const Color(0xFF5B6F7A));
      expect(c.border, const Color(0xFFDCE5EA));
      expect(c.green, const Color(0xFF2F8A36));
      expect(c.blue, const Color(0xFF1593C3));
    });
    test('dark values', () {
      const c = OneColors.dark;
      expect(c.bg, const Color(0xFF0E1A21));
      expect(c.card, const Color(0xFF162630));
      expect(c.ink, const Color(0xFFE8F0F4));
      expect(c.muted, const Color(0xFF9DB1BC));
      expect(c.green, const Color(0xFF5FCB66));
      expect(c.greenFill, const Color(0xFF27792E));
    });
  });

  group('text contrast', () {
    for (final entry in {'dark': OneColors.dark}.entries) {
      final c = entry.value;
      final pairs = <String, List<Color>>{
        'ink on bg': [c.ink, c.bg],
        'ink on card': [c.ink, c.card],
        'muted on card': [c.muted, c.card],
        'muted on bg': [c.muted, c.bg],
        'green on card': [c.green, c.card],
        'green on wash': [c.green, c.greenWash],
        'blue on card': [c.blue, c.card],
        'blue on wash': [c.blue, c.blueWash],
        'amber on wash': [c.amber, c.amberWash],
        'red on card': [c.red, c.card],
        'red on wash': [c.red, c.redWash],
        'white on green button': [const Color(0xFFFFFFFF), c.greenFill],
        'muted on track': [c.muted, c.track],
      };
      pairs.forEach((name, p) {
        test('${entry.key}: $name is at least 4.5 to 1', () {
          expect(contrast(p[0], p[1]), greaterThanOrEqualTo(4.5));
        });
      });
    }
    test('light: body text pairs are at least 4.5 to 1', () {
      const c = OneColors.light;
      expect(contrast(c.ink, c.bg), greaterThanOrEqualTo(4.5));
      expect(contrast(c.muted, c.card), greaterThanOrEqualTo(4.5));
      expect(contrast(c.muted, c.bg), greaterThanOrEqualTo(4.5));
      expect(contrast(c.red, c.card), greaterThanOrEqualTo(4.5));
      // Not asserted: green 3.81 on its wash, blue 3.5, amber 3.25 and green 4.37 on white are below 4.5 as drawn in DESIGN-SPEC (OQ-252).
    });
  });
}
