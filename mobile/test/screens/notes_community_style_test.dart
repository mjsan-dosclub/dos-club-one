import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/notifications/notifications_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Fidelity checks (CLAUDE.md section 10) for boards M13 (Notifications) and M12 (Tips and hall of fame): values copied from the board HTML.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  final c = OneColors.light;

  Future<void> start(WidgetTester t, String row, {void Function(FakeApi)? setup}) async {
    t.view.physicalSize = const Size(390 * 3, 5400);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    final api = FakeApi();
    setup?.call(api);
    await t.pumpWidget(ProviderScope(
      overrides: [
        apiProvider.overrideWithValue(api),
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

  testWidgets('M13 Notifications', (t) async {
    final now = DateTime.now().toUtc();
    await start(t, 'Notifications', setup: (a) {
      a.notesData = NotesData(count: 1, items: [
        NoteItem(id: 'a', kind: 'SESSION_DONE', title: 'Your certificate for EP 20 is ready', body: 'Download it or add it to LinkedIn.', createdAt: now.subtract(const Duration(hours: 2))),
      ]);
    });
    final h = style(t, 'Notifications', at: 1);
    expect([h.fontSize, h.fontWeight, h.letterSpacing], [26, FontWeight.w600, -0.52]);
    final sub = style(t, 'Everything that needs your attention.');
    expect([sub.fontSize, sub.height, sub.color], [13.5, 1.5, c.muted]);
    final ttl = style(t, 'Your certificate for EP 20 is ready');
    expect([ttl.fontSize, ttl.fontWeight, ttl.height], [14.5, FontWeight.w600, 1.3]);
    final body = style(t, 'Download it or add it to LinkedIn.');
    expect([body.fontSize, body.height, body.color], [13, 1.5, c.muted]);
    expect([style(t, '2h').fontSize, style(t, '2h').color], [12, c.muted]);
    final dot = t.getSize(find.byWidgetPredicate((w) => w is Container && w.decoration is BoxDecoration && (w.decoration as BoxDecoration).shape == BoxShape.circle && w.constraints?.maxWidth == 9));
    expect([dot.width, dot.height], [9, 9]);
    final h2 = style(t, 'How we reach you');
    expect([h2.fontSize, h2.fontWeight], [17, FontWeight.w600]);
    final row = style(t, 'Session reminder, 1 day before');
    expect([row.fontSize, row.fontWeight], [14.5, FontWeight.w500]);
    // Known difference, owner-approved (DC-299, OQ-301): the board draws a switch and an "Email" line; the app shows the web's fixed badge.
    expect(find.byType(OneSwitch), findsNothing);
    expect(find.byType(OnePill), findsWidgets);
  });

  testWidgets('M12 Tips and hall of fame', (t) async {
    await start(t, 'Tips and hall of fame');
    final h = style(t, 'Tips and hall of fame', at: 1);
    expect([h.fontSize, h.fontWeight, h.letterSpacing], [26, FontWeight.w600, -0.52]);
    final sub = style(t, 'Short takeaways from episodes, and the people who stood out.');
    expect([sub.fontSize, sub.height, sub.color], [13.5, 1.5, c.muted]);
    final tip = style(t, 'Make your first pull request a documentation fix.');
    expect([tip.fontSize, tip.height], [15, 1.5]);
    final h2 = style(t, 'Hall of fame · EP 20');
    expect([h2.fontSize, h2.fontWeight], [17, FontWeight.w600]);
    expect(style(t, 'Student A').fontWeight, FontWeight.w600);
    expect([style(t, 'Sample College').fontSize, style(t, 'Sample College').color], [13, c.muted]);
    final cards = t.widgetList<OneCard>(find.byType(OneCard)).toList();
    expect(cards.first.padding, 16); // a tip
    expect(cards.last.padding, 14); // an award
    final av = t.getSize(find.ancestor(of: find.text('S').first, matching: find.byType(Container)).first);
    expect([av.width, av.height], [44, 44]);
  });
}
