import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/auth_models.dart';
import 'package:one/core/links.dart';
import 'package:one/events/events_models.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Fidelity checks (CLAUDE.md section 10) for boards M10 (Event detail), M35 (Splash) and M36 (Loading, no connection): values copied from the board HTML.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  final c = OneColors.light;

  TextStyle style(WidgetTester t, String text, {int at = 0}) => t.widget<Text>(find.text(text).at(at)).style!;

  Future<void> open(WidgetTester t, {FakeApi? api, MemoryStore? store, Duration splash = Duration.zero, bool settle = true}) async {
    t.view.physicalSize = const Size(390 * 3, 6000);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    await t.pumpWidget(ProviderScope(
      overrides: [
        apiProvider.overrideWithValue(api ?? FakeApi()),
        sessionStoreProvider.overrideWithValue(store ?? MemoryStore()..token = 'tok-1'),
        browserProvider.overrideWithValue(FakeBrowser(() => {})),
        linkOpenerProvider.overrideWithValue((u) async => true),
        ...lockOverrides(splash: splash),
      ],
      child: const OneApp(themeMode: ThemeMode.light),
    ));
    settle ? await t.pumpAndSettle() : await t.pump();
  }

  testWidgets('M10 Event detail', (t) async {
    final api = FakeApi();
    api.eventDetails = {
      20: const EventDetail(
        id: 20, episode: 20, title: 'Reading real code', date: '2026-11-27', time: '7:00 PM - 8:00 PM', mode: 'Online', recap: 'Short summary.\n\nSecond paragraph.',
        upcoming: false, registered: true, canRegister: false, speakerName: 'Sam Speaker', speakerDesignation: 'Engineer · Example Co',
        attendance: EventAttendance(status: 'present', minutes: 52, certificate: 'download'),
        lounge: EventLounge(notes: 'First note.\n\nSecond note.', recordingUrl: 'https://rec.example.test/1', materials: [EventMaterial(title: 'Slides', url: 'https://s.example.test/a')]),
      ),
    };
    await open(t, api: api);
    await t.tap(find.text('Events'));
    await t.pumpAndSettle();
    await t.tap(find.text('EP 20 · Reading real code'));
    await t.pumpAndSettle();
    final h = style(t, 'EP 20 · Reading real code');
    expect([h.fontSize, h.fontWeight, h.letterSpacing, h.height], [24, FontWeight.w600, -0.48, 1.2]);
    expect([style(t, 'Friday 27 Nov 2026 · Zoom').fontSize, style(t, 'Friday 27 Nov 2026 · Zoom').color], [13.5, c.muted]);
    final min = style(t, '52 minutes');
    expect([min.fontSize, min.fontWeight], [22, FontWeight.w600]);
    final h2 = style(t, 'Public recap');
    expect([h2.fontSize, h2.fontWeight], [17, FontWeight.w600]);
    final rec = style(t, 'Short summary.');
    expect([rec.fontSize, rec.height, rec.color], [14, 1.55, c.muted]);
    final notes = style(t, 'Speaker notes and takeaways');
    expect([notes.fontSize, notes.fontWeight], [15, FontWeight.w600]);
    expect([style(t, 'Notes shared by the team after the session.').fontSize, style(t, 'Notes shared by the team after the session.').color], [13.5, c.muted]);
    expect([style(t, 'Recording').fontSize, style(t, 'Recording').fontWeight], [15, FontWeight.w500]);
    final av = t.getSize(find.byWidgetPredicate((w) => w is Container && w.decoration is BoxDecoration && (w.decoration as BoxDecoration).shape == BoxShape.circle && w.constraints?.maxWidth == 44).first);
    expect([av.width, av.height], [44, 44]);
    expect(t.getSize(find.widgetWithText(OneButton, 'Download certificate')).height, greaterThanOrEqualTo(46));
  });

  testWidgets('M35 Splash', (t) async {
    await open(t, store: MemoryStore(), splash: const Duration(seconds: 5), settle: false);
    expect(find.text('Descience Open Source Club'), findsOneWidget);
    final sub = style(t, 'Descience Open Source Club');
    expect([sub.fontSize, sub.color], [14, c.muted]);
    final mark = t.getSize(find.byWidgetPredicate((w) => w is Image && w.semanticLabel == 'DOS Club'));
    expect([mark.width, mark.height], [132, 132]);
    final title = t.widget<Text>(find.byWidgetPredicate((w) => w is Text && w.textSpan != null && w.textSpan!.toPlainText() == 'DOS Club One'));
    expect([title.style!.fontSize, title.style!.fontWeight, title.style!.letterSpacing], [30, FontWeight.w600, -0.75]);
    final foot = style(t, 'An initiative of Touchmark Descience Pvt Ltd');
    expect([foot.fontSize, foot.height, foot.color], [12, 1.5, c.muted]);
    await t.pumpWidget(const SizedBox());
  });

  testWidgets('M36 No connection', (t) async {
    await open(t, api: FakeApi()..meResult = const MeResult.failed(MeFailure.offline));
    final ttl = style(t, 'We could not reach DOS Club One');
    expect([ttl.fontSize, ttl.fontWeight, ttl.color], [16, FontWeight.w600, c.red]);
    final body = style(t, 'Check your internet and try again. Certificates you opened before are still on this phone.');
    expect([body.fontSize, body.height, body.color], [13.5, 1.5, c.muted]);
    final h = style(t, 'Getting your week ready');
    expect([h.fontSize, h.fontWeight], [20, FontWeight.w600]);
    expect([style(t, 'Checking your membership and sessions.').fontSize, style(t, 'Checking your membership and sessions.').color], [13.5, c.muted]);
    final mark = t.getSize(find.byWidgetPredicate((w) => w is Image && w.semanticLabel == 'DOS Club'));
    expect([mark.width, mark.height], [96, 96]);
    expect(t.getTopLeft(find.text('Getting your week ready')).dx, greaterThan(24)); // centred, inside the 24 padding
    expect(t.getTopLeft(find.widgetWithText(OneButton, 'Try again')).dx, 24 + 1 + 16); // page padding 24, card border 1, card padding 16
    expect(t.getSize(find.widgetWithText(OneButton, 'Try again')).height, greaterThanOrEqualTo(46));
  });
}
