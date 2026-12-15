import 'dart:io';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:one/core/fields.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/widgets.dart';
import 'package:one/screens/zing_panes.dart';

import '../support/fonts.dart';

/// Manrope rollout (owner handoff, DC-344): one font family everywhere, with the weights and spacing of the boards.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  Future<void> show(WidgetTester t, Widget w, {Brightness b = Brightness.light}) => t.pumpWidget(MaterialApp(theme: oneTheme(b), home: Scaffold(body: Center(child: w))));
  TextStyle style(WidgetTester t, String text) => t.widget<Text>(find.text(text)).style!;

  test('FNT-1 only Manrope is bundled, with the four weights, its license, and no old font files', () {
    final pubspec = File('pubspec.yaml').readAsStringSync();
    final fonts = pubspec.substring(pubspec.indexOf('  fonts:'), pubspec.indexOf('  assets:'));
    expect(RegExp(r'- family: (.+)').allMatches(fonts).map((m) => m.group(1)).toList(), ['Manrope']);
    expect(RegExp(r'weight: (\d+)').allMatches(fonts).map((m) => m.group(1)).toList(), ['400', '500', '600', '700']);
    for (final f in ['Manrope_400Regular.ttf', 'Manrope_500Medium.ttf', 'Manrope_600SemiBold.ttf', 'Manrope_700Bold.ttf', 'OFL-Manrope.txt']) {
      expect(File('assets/fonts/$f').existsSync(), isTrue, reason: f);
    }
    final left = Directory('assets/fonts').listSync().map((e) => e.path.split('/').last).where((n) => !n.contains('Manrope'));
    expect(left, isEmpty, reason: 'old fonts must go');
  });

  test('FNT-2 no source file names another font, and every explicit fontFamily is Manrope', () {
    for (final e in Directory('lib').listSync(recursive: true).whereType<File>().where((f) => f.path.endsWith('.dart'))) {
      final src = e.readAsStringSync();
      expect(src, isNot(contains('JetBrains')), reason: e.path);
      expect(src, isNot(contains('Space Grotesk')), reason: e.path);
      expect(src, isNot(contains('monoFont')), reason: e.path);
      for (final m in RegExp(r'fontFamily: ([^,)]+)').allMatches(src)) {
        expect(m.group(1), anyOf('appFont', "'Manrope'"), reason: '${e.path}: ${m.group(0)}');
      }
    }
  });

  test('FNT-3 both themes use Manrope', () {
    expect(appFont, 'Manrope');
    for (final b in Brightness.values) {
      final th = oneTheme(b);
      expect(th.textTheme.bodyMedium!.fontFamily, 'Manrope');
      expect(th.textTheme.titleLarge!.fontFamily, 'Manrope');
    }
  });

  for (final b in Brightness.values) {
    testWidgets('FNT-4 (${b.name}) buttons are Manrope 600 with normal spacing, same size as before', (t) async {
      await show(t, OneButton('Save profile', onPressed: () {}), b: b);
      final s = style(t, 'Save profile');
      expect([s.fontFamily, s.fontSize, s.fontWeight, s.letterSpacing], [appFont, 12.5, FontWeight.w600, 0]);
      await show(t, ProviderButton(provider: 'Google', onPressed: () {}), b: b);
      final p = style(t, 'Continue with Google');
      expect([p.fontFamily, p.fontSize, p.fontWeight, p.letterSpacing], [appFont, 13, FontWeight.w600, 0]);
    });

    testWidgets('FNT-5 (${b.name}) chips, tab pills and segments are Manrope 600 with normal spacing', (t) async {
      await show(t, const ZingChip('Remote only'), b: b);
      var s = style(t, 'Remote only');
      expect([s.fontFamily, s.fontSize, s.fontWeight, s.letterSpacing], [appFont, 12.5, FontWeight.w600, 0]);
      await show(t, ZingPills(pane: 0, onPick: (_) {}), b: b);
      for (final name in ['Aha picks', 'Find your team']) {
        s = style(t, name);
        expect([s.fontFamily, s.fontSize, s.fontWeight, s.letterSpacing], [appFont, 13, FontWeight.w600, 0], reason: name);
      }
      await show(t, OneSegmented<String>(value: 'a', options: const ['a', 'b'], labelOf: (o) => 'Seg $o', onChanged: (_) {}), b: b);
      s = style(t, 'Seg a');
      expect([s.fontFamily, s.fontSize, s.fontWeight, s.letterSpacing], [appFont, 13.5, FontWeight.w600, 0]);
    });

    testWidgets('FNT-6 (${b.name}) input values, placeholders and dropdown values are Manrope 400 with normal spacing', (t) async {
      final ctl = TextEditingController(text: 'Chennai');
      await show(t, OneInput(controller: ctl, placeholder: 'Your city', prefix: '+91'), b: b);
      final field = t.widget<EditableText>(find.byType(EditableText));
      expect([field.style.fontFamily, field.style.fontSize, field.style.fontWeight, field.style.letterSpacing], [appFont, 15, FontWeight.w400, 0]);
      final deco = t.widget<TextField>(find.byType(TextField)).decoration!;
      expect([deco.hintStyle!.fontFamily, deco.hintStyle!.fontWeight, deco.hintStyle!.letterSpacing], [appFont, FontWeight.w400, 0]);
      expect([style(t, '+91 ').fontFamily, style(t, '+91 ').fontWeight], [appFont, FontWeight.w400]);
      await show(t, OneSelect<String>(value: 'Tamil Nadu', options: const ['Tamil Nadu'], labelOf: (o) => o, onChanged: (_) {}), b: b);
      final v = style(t, 'Tamil Nadu');
      expect([v.fontFamily, v.fontSize, v.fontWeight, v.letterSpacing], [appFont, 15, FontWeight.w400, 0]);
    });
  }

  testWidgets('FNT-7 badges and section labels keep their board spacing, in Manrope', (t) async {
    await show(t, const OnePill('2 new'));
    final badge = style(t, '2 new');
    expect([badge.fontFamily, badge.fontSize, badge.letterSpacing], [appFont, 11, closeTo(0.33, 0.001)]);
    await show(t, const MonoLabel('Your interests'));
    final label = style(t, 'YOUR INTERESTS');
    expect([label.fontFamily, label.fontSize, label.letterSpacing], [appFont, 10.5, closeTo(1.05, 0.001)]);
  });
}
