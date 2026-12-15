import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/screens/zing_panes.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Fidelity checks (CLAUDE.md section 10) for boards M19, M21, M22 and M23: sizes, weights, colours, padding and radius copied from the board HTML.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  Future<void> start(WidgetTester t, String pill) async {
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
    await t.tap(find.text('Hackathons').last);
    await t.pumpAndSettle();
    await t.ensureVisible(find.text(pill));
    await t.pumpAndSettle();
    await t.tap(find.text(pill));
    await t.pumpAndSettle();
  }

  TextStyle style(WidgetTester t, String text) => t.widget<Text>(find.text(text).first).style!;
  OneColors c() => OneColors.light;

  testWidgets('header, pills and sub line (all four boards)', (t) async {
    await start(t, 'Find your team');
    final h1 = style(t, 'Hackathons');
    expect([h1.fontSize, h1.fontWeight, h1.letterSpacing], [26, FontWeight.w600, -0.52]);
    final sub = style(t, 'We find the hackathons and the people.');
    expect([sub.fontSize, sub.height, sub.color], [13.5, 1.5, c().muted]);
    final on = style(t, 'Find your team');
    expect([on.fontSize, on.fontWeight, on.color], [13, FontWeight.w600, c().green]);
    final off = style(t, 'Aha picks');
    expect([off.fontSize, off.fontWeight, off.letterSpacing, off.color], [13, FontWeight.w600, 0, c().muted]); // Manrope rollout: tab pills are 600 on and off, as on boards M18 and M19
    final box = t.widget<Container>(find.ancestor(of: find.text('Find your team'), matching: find.byType(Container)).first);
    expect(box.padding, const EdgeInsets.symmetric(horizontal: 16, vertical: 9));
    final d = box.decoration as BoxDecoration;
    expect([d.color, d.borderRadius, (d.border as Border).top.color], [c().greenWash, BorderRadius.circular(999), c().green]);
  });

  testWidgets('M21 cards, headings, evidence lines and the request button', (t) async {
    await start(t, 'Find your team');
    final head = style(t, 'Your best matches');
    expect([head.fontSize, head.fontWeight], [17, FontWeight.w600]);
    final ev = style(t, 'Sample Hackathon One');
    expect([ev.fontSize, ev.fontWeight], [15, FontWeight.w600]);
    final name = style(t, 'Member A1');
    expect([name.fontSize, name.fontWeight], [17, FontWeight.w600]);
    final hidden = style(t, 'Name and college hidden');
    expect([hidden.fontSize, hidden.color], [12.5, c().muted]);
    final safe = style(t, 'No search, no browsing, no list of members. Only the AI suggests.');
    expect([safe.fontSize, safe.height], [13.5, 1.45]);
    final card = t.widget<Container>(find.descendant(of: find.byType(OneCard).first, matching: find.byType(Container)).first);
    expect(card.padding, const EdgeInsets.all(16));
    final btn = find.widgetWithText(OneButton, 'Request to join my team').first;
    expect(t.getSize(btn).height, greaterThanOrEqualTo(46));
  });

  testWidgets('M23 rows, chips and switches', (t) async {
    await start(t, 'Saved and alerts');
    final title = style(t, 'Sample Hackathon One');
    expect([title.fontWeight], [FontWeight.w600]);
    final sub = style(t, 'Online · 12 Jan 2027');
    expect([sub.fontSize, sub.color], [12.5, c().muted]);
    final a = style(t, 'New hackathon that matches me');
    expect([a.fontSize, a.fontWeight], [14.5, FontWeight.w500]);
    final hint = style(t, 'The moment one is approved');
    expect([hint.fontSize, hint.height, hint.color], [12.5, 1.4, c().muted]);
    final chip = style(t, '✓ Social good');
    expect([chip.fontFamily, chip.fontSize, chip.fontWeight, chip.letterSpacing, chip.color], [appFont, 12.5, FontWeight.w600, 0, c().green]);
    final chipBox = t.widget<Container>(find.ancestor(of: find.text('✓ Social good'), matching: find.byType(Container)).first);
    expect(chipBox.padding, const EdgeInsets.symmetric(horizontal: 12, vertical: 8));
    expect((chipBox.decoration as BoxDecoration).color, c().greenWash);
    final off = t.widget<Container>(find.ancestor(of: find.text('Health'), matching: find.byType(Container)).first);
    expect((off.decoration as BoxDecoration).color, c().track);
    expect(t.getSize(find.byType(OneSwitch).first), const Size(46, 28));
  });

  testWidgets('M19 section titles, field boxes and labels', (t) async {
    await start(t, 'Zing profile');
    final lights = style(t, 'What lights you up?');
    expect([lights.fontSize, lights.fontWeight], [18, FontWeight.w600]);
    final sec = style(t, 'Skills and roles');
    expect([sec.fontSize, sec.fontWeight], [17, FontWeight.w600]);
    final lab = ((t.widget<RichText>(find.text('Skills you have', findRichText: true).first).text as TextSpan).children!.first as TextSpan).style!;
    expect([lab.fontSize, lab.fontWeight], [13, FontWeight.w600]);
    final val = style(t, 'React, research, prototyping');
    expect([val.fontSize, val.color], [15, c().ink]);
    final box = t.widget<Container>(find.ancestor(of: find.text('React, research, prototyping'), matching: find.byType(Container)).first);
    expect(box.padding, const EdgeInsets.symmetric(horizontal: 14, vertical: 13));
    expect(box.constraints!.minHeight, 46);
    expect((box.decoration as BoxDecoration).borderRadius, BorderRadius.circular(12));
  });

  testWidgets('M22 fact rows and limits', (t) async {
    await start(t, 'Find your team');
    await t.ensureVisible(find.text('See my requests'));
    await t.tap(find.text('See my requests'));
    await t.pumpAndSettle();
    final fact = t.widget<Container>(find.ancestor(of: find.text('Their role'), matching: find.byType(Container)).first);
    expect(fact.padding, const EdgeInsets.symmetric(vertical: 10));
    expect([style(t, 'Their role').fontSize, style(t, 'Their role').color], [14, c().muted]);
    expect(style(t, 'Frontend and presenting').fontWeight, FontWeight.w500);
    expect(find.byType(ZingFact), findsWidgets);
    final report = style(t, 'Report this request');
    expect([report.fontSize, report.fontWeight, report.color], [13.5, FontWeight.w600, c().red]);
    final h = style(t, 'Request to join a team');
    expect([h.fontSize, h.fontWeight], [17, FontWeight.w600]);
  });
}
