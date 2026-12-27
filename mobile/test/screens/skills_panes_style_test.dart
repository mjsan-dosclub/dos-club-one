import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/hackathons/hackathons_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';
import 'package:one/renewal/in_app_renewal.dart';

/// Fidelity checks (CLAUDE.md section 10) for boards M15 (Skills, My profile), M16 (Career plan) and M17 (Internships): values copied from the board HTML.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  final c = OneColors.light;

  TextStyle style(WidgetTester t, String text, {int at = 0}) => t.widget<Text>(find.text(text).at(at)).style!;

  Future<void> start(WidgetTester t, String pane) async {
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
    await t.tap(find.text('Skills').last);
    await t.pumpAndSettle();
    await t.ensureVisible(find.text(pane));
    await t.tap(find.text(pane));
    await t.pumpAndSettle();
  }

  testWidgets('M15 My profile', (t) async {
    await start(t, 'My profile');
    final h = style(t, 'Skills');
    expect([h.fontSize, h.fontWeight, h.letterSpacing], [26, FontWeight.w600, -0.52]);
    final on = style(t, 'My profile');
    expect([on.fontSize, on.fontWeight, on.color], [13, FontWeight.w600, c.green]);
    final row = style(t, 'Personal details');
    expect([row.fontSize, row.fontWeight], [14.5, FontWeight.w600]);
    final sub = style(t, 'Name, contact, location');
    expect([sub.fontSize, sub.color], [12.5, c.muted]);
    final edit = style(t, 'Edit');
    expect([edit.fontSize, edit.fontWeight, edit.color], [13.5, FontWeight.w600, c.blue]);
    expect([style(t, 'COMPLETENESS').fontSize], [10.5]);
    final pct = style(t, '70%');
    expect([pct.fontSize, pct.fontWeight], [26, FontWeight.w600]);
    expect([style(t, 'Every new project or internship you add triggers fresh skill suggestions.').fontSize], [13]);
  });

  testWidgets('M16 Career plan', (t) async {
    await start(t, 'Career plan');
    final role = style(t, 'Data Analyst');
    expect([role.fontSize, role.fontWeight], [20, FontWeight.w600]);
    final change = style(t, 'Change ▾');
    expect([change.fontWeight, change.color], [FontWeight.w600, c.blue]);
    final h2 = style(t, 'Skill gaps');
    expect([h2.fontSize, h2.fontWeight], [17, FontWeight.w600]);
    final gap = style(t, 'Needed: Intermediate · You: None');
    expect([gap.fontSize, gap.color], [12.5, c.muted]);
    final upd = style(t, 'Update');
    expect([upd.fontSize, upd.fontWeight, upd.color], [13.5, FontWeight.w600, c.blue]);
    expect(style(t, 'Learn spreadsheets').fontSize, 14.5);
    final num = t.getSize(find.byWidgetPredicate((w) => w is Container && w.decoration is BoxDecoration && (w.decoration as BoxDecoration).shape == BoxShape.circle && w.constraints?.maxWidth == 28).first);
    expect([num.width, num.height], [28, 28]);
    final ses = style(t, 'EP 24 · Data in the open');
    expect([ses.fontSize, ses.fontWeight], [15, FontWeight.w500]);
  });

  testWidgets('M17 Internships', (t) async {
    await start(t, 'Internships');
    final cur = style(t, 'Data Analyst Intern · Sample Company');
    expect([cur.fontSize, cur.fontWeight], [18, FontWeight.w600]);
    final wk = t.widget<Text>(find.textContaining('Week 6 of 12')).style!;
    expect([wk.fontSize, wk.color], [13.5, c.muted]);
    final h2 = style(t, 'Weekly reports');
    expect([h2.fontSize, h2.fontWeight], [17, FontWeight.w600]);
    final week = style(t, 'Week 5');
    expect([week.fontSize, week.color], [14, c.muted]);
    expect(t.getSize(find.widgetWithText(OneButton, 'Submit week 6 report')).height, greaterThanOrEqualTo(46));
  });

  testWidgets('M27 Renewal state card: Could not load', (t) async {
    t.view.physicalSize = const Size(390 * 3, 6000);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    final api = FakeApi()..renewalError = Exception('offline');
    await t.pumpWidget(ProviderScope(
      overrides: [
        inAppRenewalProvider.overrideWithValue(true),
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'),
        browserProvider.overrideWithValue(FakeBrowser(() => {})),
        linkOpenerProvider.overrideWithValue((u) async => true),
        ...lockOverrides(),
      ],
      child: const OneApp(themeMode: ThemeMode.light),
    ));
    await t.pumpAndSettle();
    for (final x in ['More', 'Billing', 'Renew now']) {
      await t.tap(find.text(x).last);
      await t.pumpAndSettle();
    }
    final ttl = style(t, 'We could not load your renewal');
    expect([ttl.fontSize, ttl.fontWeight, ttl.color], [16, FontWeight.w600, c.red]);
    final body = style(t, 'Check your connection and try again.');
    expect([body.fontSize, body.height, body.color], [13.5, 1.5, c.muted]);
    expect(t.widgetList<OneCard>(find.byType(OneCard)).first.padding, 16);
    expect(t.getSize(find.widgetWithText(OneButton, 'Try again')).height, greaterThanOrEqualTo(46));
    await t.pumpWidget(const SizedBox());
  });

  testWidgets('M18 Aha picks and M20 Hackathon detail', (t) async {
    await start(t, 'Hackathons');
    final h = style(t, 'Hackathons', at: 0);
    expect([h.fontSize, h.fontWeight, h.letterSpacing], [26, FontWeight.w600, -0.52]);
    final h2 = style(t, 'Aha picks', at: 1);
    expect([h2.fontSize, h2.fontWeight], [17, FontWeight.w600]);
    final sub = style(t, 'The ones that make you say: this is what I was looking for.');
    expect([sub.fontSize, sub.height, sub.color], [13, 1.5, c.muted]);
    final name = style(t, 'Sample Hackathon One');
    expect([name.fontSize, name.fontWeight], [17, FontWeight.w600]);
    expect([style(t, 'Sample Organizer').fontSize, style(t, 'Sample Organizer').color], [13, c.muted]);
    final why = t.widget<Text>(find.textContaining('Built around education')).style!;
    expect([why.fontSize, why.height], [13.5, 1.45]);
    expect(t.getSize(find.widgetWithText(OneButton, 'View and plan').first).height, greaterThanOrEqualTo(46));
    await t.tap(find.text('View and plan').first);
    await t.pumpAndSettle();
    final back = style(t, '← Find your zing');
    expect([back.fontSize, back.fontWeight, back.color], [14, FontWeight.w600, c.blue]);
    final title = style(t, 'Sample Hackathon One');
    expect([title.fontSize, title.fontWeight, title.letterSpacing], [24, FontWeight.w600, -0.48]);
    expect([style(t, 'Sample Organizer').fontSize, style(t, 'Sample Organizer').color], [13.5, c.muted]);
    final row = style(t, 'Starts');
    expect([row.fontSize, row.color], [14, c.muted]);
    final cp = style(t, 'Plan it with the Co-Pilot');
    expect([cp.fontSize, cp.fontWeight], [17, FontWeight.w600]);
    final mode = style(t, 'Brainstorm ideas');
    expect([mode.fontSize, mode.fontWeight], [15, FontWeight.w500]);
    final next = style(t, 'Register on the official page');
    expect([next.fontSize, next.fontWeight], [16, FontWeight.w600]);
  });

  testWidgets('M24 state card (no interests)', (t) async {
    t.view.physicalSize = const Size(390 * 3, 6000);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    final api = FakeApi()..hackData = const HackathonsData(webUrl: 'https://one.example.test/zing', interests: [], picks: []);
    await t.pumpWidget(ProviderScope(
      overrides: [
        inAppRenewalProvider.overrideWithValue(true),
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'),
        browserProvider.overrideWithValue(FakeBrowser(() => {})),
        linkOpenerProvider.overrideWithValue((u) async => true),
        ...lockOverrides(),
      ],
      child: const OneApp(themeMode: ThemeMode.light),
    ));
    await t.pumpAndSettle();
    await t.tap(find.text('Hackathons').last);
    await t.pumpAndSettle();
    final lab = style(t, 'NO INTERESTS YET');
    expect([lab.fontSize, lab.letterSpacing, lab.color], [10.5, 1.05, c.muted]);
    final ttl = style(t, 'Tell us what lights you up');
    expect([ttl.fontSize, ttl.fontWeight, ttl.color], [16, FontWeight.w600, c.ink]);
    final body = style(t, 'Pick a few interests and we will find hackathons made for you.');
    expect([body.fontSize, body.height, body.color], [13.5, 1.5, c.muted]);
    expect(t.widgetList<OneCard>(find.byType(OneCard)).first.padding, 16);
    expect(t.getSize(find.widgetWithText(OneButton, 'Choose interests')).height, greaterThanOrEqualTo(46));
  });

  testWidgets('M27 Renew loading: four grey bars in a card', (t) async {
    t.view.physicalSize = const Size(390 * 3, 6000);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    final api = FakeApi()..renewalHold = Completer<void>();
    await t.pumpWidget(ProviderScope(
      overrides: [
        inAppRenewalProvider.overrideWithValue(true),
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'),
        browserProvider.overrideWithValue(FakeBrowser(() => {})),
        linkOpenerProvider.overrideWithValue((u) async => true),
        ...lockOverrides(),
      ],
      child: const OneApp(themeMode: ThemeMode.light),
    ));
    await t.pumpAndSettle();
    for (final x in ['More', 'Billing', 'Renew now']) {
      await t.tap(find.text(x).last);
      await t.pumpAndSettle();
    }
    expect(find.text('LOADING'), findsOneWidget);
    final bars = t.widgetList<Container>(find.byWidgetPredicate((w) => w is Container && w.constraints?.maxHeight == 14)).toList();
    expect(bars.length, 4);
    expect(t.getSize(find.byWidget(bars.first)).height, 14);
    api.renewalHold!.complete();
    await t.pumpAndSettle();
    await t.pumpWidget(const SizedBox());
  });
}
