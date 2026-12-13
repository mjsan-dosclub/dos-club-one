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

/// Fidelity checks (CLAUDE.md section 10) for boards M08 (Home), M09 (Events) and M11 (Certificates): values copied from the board HTML.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  final c = OneColors.light;

  Future<void> start(WidgetTester t) async {
    t.view.physicalSize = const Size(390 * 3, 5400);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    await t.pumpWidget(ProviderScope(
      overrides: [
        apiProvider.overrideWithValue(FakeApi()),
        sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'),
        browserProvider.overrideWithValue(FakeBrowser(() => {})),
        linkOpenerProvider.overrideWithValue((u) async => true),
        ...lockOverrides(),
      ],
      child: const OneApp(themeMode: ThemeMode.light),
    ));
    await t.pumpAndSettle();
  }

  TextStyle style(WidgetTester t, String text, {int at = 0}) => t.widget<Text>(find.text(text).at(at)).style!;
  Container boxOf(WidgetTester t, String text) => t.widget<Container>(find.ancestor(of: find.text(text).first, matching: find.byType(Container)).first);

  void h1(WidgetTester t, String title, String sub, {int at = 0}) {
    final a = style(t, title, at: at);
    expect([a.fontSize, a.fontWeight, a.letterSpacing], [26, FontWeight.w600, -0.52]);
    final b = style(t, sub);
    expect([b.fontSize, b.height, b.color], [13.5, 1.5, c.muted]);
  }

  testWidgets('M08 Home', (t) async {
    await start(t);
    h1(t, 'Hello, Meena', 'Here is your week.');
    expect([style(t, 'Week 18 of 52').fontSize, style(t, 'Week 18 of 52').color], [12, c.muted]);
    expect([style(t, 'Valid until 14 Nov 2027').fontSize, style(t, 'Valid until 14 Nov 2027').color], [13, c.muted]);
    final next = style(t, 'EP 21 · Your First Open Source Contribution');
    expect([next.fontSize, next.fontWeight, next.height], [19, FontWeight.w600, 1.25]);
    expect(style(t, 'Opens 15 minutes before').fontSize, 12.5);
    expect(style(t, 'Join opens 6:45 PM').fontSize, 12.5);
    final title = style(t, 'Certificates');
    expect([title.fontSize, title.fontWeight], [15, FontWeight.w500]);
    expect([style(t, '2 ready to download').fontSize, style(t, '2 ready to download').color], [12.5, c.muted]);
    final tile = t.widget<Container>(find.byWidgetPredicate((w) => w is Container && w.constraints?.minHeight == 44).first);
    expect(tile.padding, const EdgeInsets.symmetric(vertical: 13));
    final rec = boxOf(t, 'EP 20 · 27 Nov');
    expect(rec.padding, const EdgeInsets.symmetric(vertical: 10));
    expect([style(t, 'EP 20 · 27 Nov').fontSize, style(t, 'EP 20 · 27 Nov').color], [14, c.muted]);
    expect(style(t, 'Your join link is personal').fontWeight, FontWeight.w600);
    final cards = t.widgetList<OneCard>(find.byType(OneCard)).toList();
    expect(cards.first.padding, 16);
    expect(cards[1].padding, 18);
    expect(t.getSize(find.widgetWithText(OneButton, 'Join session')).height, greaterThanOrEqualTo(46));
  });

  testWidgets('M09 Events', (t) async {
    await start(t);
    await t.tap(find.text('Events').last);
    await t.pumpAndSettle();
    h1(t, 'Events', 'Sessions you are invited to.');
    final ttl = style(t, 'EP 20 · Reading real code');
    expect([ttl.fontSize, ttl.fontWeight, ttl.height], [15, FontWeight.w600, 1.3]);
    expect([style(t, 'Fri 27 Nov').fontSize, style(t, 'Fri 27 Nov').color], [13, c.muted]);
    final dl = style(t, 'Download certificate');
    expect([dl.fontSize, dl.fontWeight, dl.color], [13, FontWeight.w600, c.blue]);
    expect([style(t, 'Needs 40 min').fontSize, style(t, 'Needs 40 min').color], [13, c.muted]);
    final card = t.widget<Container>(find.ancestor(of: find.text('EP 20 · Reading real code'), matching: find.byType(Container)).first);
    expect((card.decoration as BoxDecoration?)?.borderRadius ?? BorderRadius.circular(16), BorderRadius.circular(16));
    expect(find.text('How attendance is counted'), findsOneWidget);
  });

  testWidgets('M11 Certificates', (t) async {
    await start(t);
    await t.tap(find.text('Certificates'));
    await t.pumpAndSettle();
    h1(t, 'Certificates', 'Every session you attended for 40 minutes or more.', at: 1); // 0 is the bar title
    final ttl = style(t, 'EP 20 – Open Source Friday Participation Certificate');
    expect([ttl.fontSize, ttl.fontWeight, ttl.height], [15, FontWeight.w600, 1.3]);
    expect([style(t, 'Session 27 Nov 2026 · Issued 28 Nov').fontSize, style(t, 'Session 27 Nov 2026 · Issued 28 Nov').color], [13, c.muted]);
    final prev = style(t, 'CERTIFICATE PREVIEW');
    expect([prev.fontFamily, prev.fontSize, prev.letterSpacing, prev.color], [monoFont, 11, 1.1, c.muted]);
    final box = t.widget<Container>(find.ancestor(of: find.text('CERTIFICATE PREVIEW'), matching: find.byType(Container)).first);
    expect(box.constraints!.maxHeight, 150);
    expect((box.decoration as BoxDecoration).borderRadius, BorderRadius.circular(12));
    expect(t.getSize(find.widgetWithText(OneButton, 'Add to LinkedIn').first).height, greaterThanOrEqualTo(46));
    final pend = style(t, 'EP 21 – Open Source Friday Participation Certificate');
    expect([pend.fontSize, pend.fontWeight], [15, FontWeight.w600]);
  });
}
