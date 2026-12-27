import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';
import 'package:one/renewal/in_app_renewal.dart';

/// Fidelity checks (CLAUDE.md section 10) for boards M26 (Renewal), M14 (Skills) and M30 (My profile): values copied from the board HTML.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  final c = OneColors.light;

  Future<void> start(WidgetTester t, List<String> taps) async {
    t.view.physicalSize = const Size(390 * 3, 6000);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    await t.pumpWidget(ProviderScope(
      overrides: [
        inAppRenewalProvider.overrideWithValue(true),
        apiProvider.overrideWithValue(FakeApi()),
        sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'),
        browserProvider.overrideWithValue(FakeBrowser(() => {})),
        linkOpenerProvider.overrideWithValue((u) async => true),
        ...lockOverrides(),
      ],
      child: const OneApp(themeMode: ThemeMode.light),
    ));
    await t.pumpAndSettle();
    for (final x in taps) {
      await t.tap(find.text(x).last);
      await t.pumpAndSettle();
    }
  }

  TextStyle style(WidgetTester t, String text, {int at = 0}) => t.widget<Text>(find.text(text).at(at)).style!;
  void h1(WidgetTester t, String title, String sub, {int at = 0}) {
    final a = style(t, title, at: at);
    expect([a.fontSize, a.fontWeight, a.letterSpacing], [26, FontWeight.w600, -0.52]);
    final b = style(t, sub);
    expect([b.fontSize, b.height, b.color], [13.5, 1.5, c.muted]);
  }

  TextStyle label(WidgetTester t, String text) {
    final r = t.widget<RichText>(find.byWidgetPredicate((w) => w is RichText && w.text.toPlainText().startsWith(text) && w.text.toPlainText().length <= text.length + 2).first);
    return (r.text as TextSpan).children!.first.style!;
  }

  testWidgets('M26 Renewal', (t) async {
    await start(t, ['More', 'Billing', 'Renew now']);
    h1(t, 'Renew your membership', 'Keep your sessions, certificates, Skills and Passport for another 52 weeks.');
    final sec = style(t, 'Your details for renewal');
    expect([sec.fontSize, sec.fontWeight], [17, FontWeight.w600]);
    final lab = label(t, 'Year of study');
    expect([lab.fontSize, lab.fontWeight], [13, FontWeight.w600]);
    final hint = style(t, 'You can pick 2nd year, 3rd year, 4th year or Passed out.');
    expect([hint.fontSize, hint.color], [12, c.muted]);
    final mem = style(t, 'DOS Club individual, 52 weeks');
    expect([mem.fontSize, mem.fontWeight], [16, FontWeight.w600]);
    expect([style(t, 'Member since').fontSize, style(t, 'Member since').color], [14, c.muted]);
    expect([style(t, '15 Dec 2026').fontSize, style(t, '15 Dec 2026').fontWeight], [14, FontWeight.w500]);
    expect([style(t, 'Price, without GST').fontSize, style(t, 'Price, without GST').color], [13.5, c.muted]);
    expect([style(t, 'Rs 1000', at: 1).fontSize, style(t, 'Rs 1000', at: 1).fontWeight], [26, FontWeight.w600]);
    expect(t.getSize(find.widgetWithText(OneButton, 'Continue to payment')).height, greaterThanOrEqualTo(46));
    await t.pumpWidget(const SizedBox());
  });

  testWidgets('M14 Skills', (t) async {
    await start(t, ['Skills']);
    h1(t, 'Skills', 'Your skills, mapped to real roles. Keep them current to see your readiness.', at: 0);
    final on = style(t, 'My record');
    expect([on.fontSize, on.fontWeight, on.color], [13, FontWeight.w600, c.green]);
    final off = style(t, 'My profile');
    expect([off.fontSize, off.fontWeight, off.color], [13, FontWeight.w500, c.muted]);
    final role = style(t, 'Data Analyst');
    expect([role.fontSize, role.fontWeight], [18, FontWeight.w600]);
    final pct = style(t, '62%');
    expect([pct.fontSize, pct.fontWeight, pct.color], [28, FontWeight.w600, c.green]);
    final h2 = style(t, 'Suggested for you');
    expect([h2.fontSize, h2.fontWeight], [17, FontWeight.w600]);
    final sug = style(t, 'SQL');
    expect([sug.fontSize, sug.fontWeight], [15, FontWeight.w600]);
    final sk = style(t, 'Python');
    expect([sk.fontSize, sk.color], [14, c.muted]);
    expect(t.getSize(find.widgetWithText(OneButton, 'Open career plan')).height, greaterThanOrEqualTo(46));
  });

  testWidgets('M30 My profile', (t) async {
    await start(t, ['More', 'My profile']);
    h1(t, 'My profile', 'Your details. They appear on your certificates and Passport.', at: 1);
    final lab = label(t, 'Full name');
    expect([lab.fontSize, lab.fontWeight], [13, FontWeight.w600]);
    final hint = style(t, 'Changes go through Super Admin.');
    expect([hint.fontSize, hint.color], [12, c.muted]);
    final box = t.widget<Container>(find.ancestor(of: find.byType(TextField).first, matching: find.byType(Container)).first);
    expect(box.padding, const EdgeInsets.symmetric(horizontal: 14, vertical: 13));
    expect(box.constraints!.minHeight, 46);
    expect((box.decoration as BoxDecoration).borderRadius, BorderRadius.circular(12));
    expect(t.getSize(find.widgetWithText(OneButton, 'Save changes')).height, greaterThanOrEqualTo(46));
    expect(t.getSize(find.byWidgetPredicate((w) => w is Container && w.constraints?.maxWidth == 22 && w.constraints?.maxHeight == 22).first), const Size(22, 22));
  });
}
