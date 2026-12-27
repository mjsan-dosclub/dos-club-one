import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';
import 'package:one/renewal/in_app_renewal.dart';

/// Fidelity checks (CLAUDE.md section 10) for boards M25 (Passport) and M29 (Billing): values copied from the board HTML.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  final c = OneColors.light;

  Future<void> start(WidgetTester t, String row) async {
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
    await t.tap(find.text('More'));
    await t.pumpAndSettle();
    await t.tap(find.text(row).last);
    await t.pumpAndSettle();
  }

  TextStyle style(WidgetTester t, String text, {int at = 0}) => t.widget<Text>(find.text(text).at(at)).style!;
  void h1(WidgetTester t, String title, String sub) {
    final a = style(t, title, at: 1); // 0 is the bar title
    expect([a.fontSize, a.fontWeight, a.letterSpacing], [26, FontWeight.w600, -0.52]);
    final b = style(t, sub);
    expect([b.fontSize, b.height, b.color], [13.5, 1.5, c.muted]);
  }

  testWidgets('M25 Passport', (t) async {
    await start(t, 'Passport');
    h1(t, 'Passport', 'Your verified record. Download it as a PDF to share.');
    expect(style(t, 'Meena Ramesh').fontSize, 22);
    expect(style(t, 'Meena Ramesh').fontWeight, FontWeight.w600);
    final id = style(t, 'DOSCLUB-PASS-7K4Q-9M2X');
    expect([id.fontFamily, id.fontSize, id.fontWeight], [appFont, 14, FontWeight.w500]);
    expect([style(t, 'Member since 4 Dec 2026').fontSize, style(t, 'Member since 4 Dec 2026').color], [12.5, c.muted]);
    final stat = style(t, 'Sessions attended');
    expect([stat.fontSize, stat.fontWeight], [13, FontWeight.w600]);
    expect([style(t, 'each one has a certificate').fontSize, style(t, 'each one has a certificate').color], [12, c.muted]);
    final h2 = style(t, 'Sessions', at: 0);
    expect([h2.fontSize, h2.fontWeight], [17, FontWeight.w600]);
    final row = style(t, 'EP 20 · Reading real code');
    expect([row.fontSize, row.fontWeight], [14, FontWeight.w600]);
    final cid = t.widget<Text>(find.byWidgetPredicate((w) => w is Text && w.data == 'OSF-EP20-S0001')).style!;
    expect([cid.fontFamily, cid.fontSize], [appFont, 12]);
    final more = style(t, 'Load 20 more');
    expect([more.fontSize, more.fontWeight, more.color], [13, FontWeight.w600, c.blue]);
    final cards = t.widgetList<OneCard>(find.byType(OneCard)).toList();
    expect(cards.first.padding, 18);
    expect(t.getSize(find.widgetWithText(OneButton, 'Download PDF')).height, greaterThanOrEqualTo(46));
  });

  testWidgets('M29 Billing', (t) async {
    await start(t, 'Billing');
    h1(t, 'Billing', 'Your membership and payments.');
    final ttl = style(t, 'DOS Club individual, 52 weeks');
    expect([ttl.fontSize, ttl.fontWeight], [18, FontWeight.w600]);
    expect([style(t, 'Term').fontSize, style(t, 'Term').color], [14, c.muted]);
    final val = style(t, '15 Dec 2026 to 14 Dec 2027');
    expect([val.fontSize, val.fontWeight], [14, FontWeight.w500]);
    final h2 = style(t, 'Payment history');
    expect([h2.fontSize, h2.fontWeight], [17, FontWeight.w600]);
    final pay = style(t, 'Membership, 52 weeks');
    expect([pay.fontSize, pay.fontWeight], [14, FontWeight.w700]);
    final rec = style(t, 'Receipt');
    expect([rec.fontSize, rec.fontWeight, rec.color], [13, FontWeight.w600, c.blue]);
    expect(t.getSize(find.widgetWithText(OneButton, 'Renew now')).height, greaterThanOrEqualTo(46));
    final foot = style(t, 'Payments are made on the Open Source Friday website. The receipt shows the price and the gateway charge. Billing is shown only to members who joined on their own. Students paid for by a college do not see this page.');
    expect([foot.fontSize, foot.height, foot.color], [12.5, 1.5, c.muted]);
  });
}
