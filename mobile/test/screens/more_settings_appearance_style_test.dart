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

/// Fidelity checks (CLAUDE.md section 10) for boards M31 (More), M32 (Settings) and M37 (Appearance): values copied from the board HTML.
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
      await t.ensureVisible(find.text(x).last);
      await t.tap(find.text(x).last);
      await t.pumpAndSettle();
    }
  }

  TextStyle style(WidgetTester t, String text, {int at = 0}) => t.widget<Text>(find.text(text).at(at)).style!;

  testWidgets('M31 More', (t) async {
    await start(t, ['More']);
    expect([style(t, 'Meena Test').fontSize, style(t, 'Meena Test').fontWeight], [19, FontWeight.w600]);
    expect([style(t, 'meena@college.example.test').fontSize, style(t, 'meena@college.example.test').color], [13, c.muted]);
    final avatar = t.getSize(find.ancestor(of: find.text('MT'), matching: find.byType(Container)).first);
    expect([avatar.width, avatar.height], [56, 56]);
    final row = style(t, 'Certificates');
    expect([row.fontSize, row.fontWeight], [15, FontWeight.w500]);
    expect([style(t, 'Membership and payments').fontSize, style(t, 'Membership and payments').color], [12.5, c.muted]);
    final tile = t.widget<Container>(find.byWidgetPredicate((w) => w is Container && w.constraints?.minHeight == 44 && w.padding == const EdgeInsets.symmetric(vertical: 13)).first);
    expect(tile.padding, const EdgeInsets.symmetric(vertical: 13));
    final icon = t.getSize(find.byWidgetPredicate((w) => w is Container && w.constraints?.maxWidth == 38 && w.constraints?.maxHeight == 38).first);
    expect([icon.width, icon.height], [38, 38]);
  });

  testWidgets('M32 Settings', (t) async {
    await start(t, ['More', 'Settings']);
    final h = style(t, 'Settings', at: 1);
    expect([h.fontSize, h.fontWeight, h.letterSpacing], [26, FontWeight.w600, -0.52]);
    final sec = style(t, 'Security');
    expect([sec.fontSize, sec.fontWeight], [17, FontWeight.w600]);
    final row = style(t, 'App lock');
    expect([row.fontSize, row.fontWeight], [14.5, FontWeight.w500]);
    final sub = style(t, 'Fingerprint, face or phone passcode');
    expect([sub.fontSize, sub.height, sub.color], [12.5, 1.4, c.muted]);
    final sw = t.getSize(find.byType(OneSwitch).first);
    expect([sw.width, sw.height], [46, 28]);
    expect([style(t, 'Sign out of this device').fontSize, style(t, 'Sign out of this device').fontWeight], [15, FontWeight.w500]);
    expect([style(t, 'Version').fontSize, style(t, 'Version').color], [14, c.muted]);
    // Board: 14 gap plus the heading's 6 margin = 20 from the h1 to "Security".
    final gap = t.getTopLeft(find.text('Security')).dy - t.getBottomLeft(find.text('Settings').at(1)).dy;
    expect(gap, 20);
  });

  testWidgets('M37 Appearance', (t) async {
    await start(t, ['More', 'Settings', 'Theme']);
    final h = style(t, 'Appearance', at: 1);
    expect([h.fontSize, h.fontWeight, h.letterSpacing], [26, FontWeight.w600, -0.52]);
    final sub = style(t, 'Choose how DOS Club One looks on this phone.');
    expect([sub.fontSize, sub.height, sub.color], [13.5, 1.5, c.muted]);
    final opt = style(t, 'Match my phone');
    expect([opt.fontSize, opt.fontWeight], [15, FontWeight.w600]);
    final s = style(t, 'Always light');
    expect([s.fontSize, s.color], [12.5, c.muted]);
    final radio = t.getSize(find.byWidgetPredicate((w) => w is Container && w.constraints?.maxWidth == 22 && w.constraints?.maxHeight == 22).first);
    expect([radio.width, radio.height], [22, 22]);
    final prev = t.getSize(find.byWidgetPredicate((w) => w is Container && w.constraints?.maxWidth == 52 && w.constraints?.maxHeight == 40).first);
    expect([prev.width, prev.height], [52, 40]);
    expect(t.getSize(find.widgetWithText(OneButton, 'Save')).height, greaterThanOrEqualTo(46));
  });
}
