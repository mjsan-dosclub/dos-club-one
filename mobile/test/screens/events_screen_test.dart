import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/core/links.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/events/events_models.dart';
import 'package:one/screens/loading_screen.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Boards M09 (Events) and M10 (Event detail), DC-287.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late FakeApi api;
  late List<Uri> opened;

  EventDetail detail({int id = 20, bool upcoming = false, bool registered = true, bool canRegister = false, EventAttendance? attendance, EventLounge? lounge, String? recap}) => EventDetail(
        id: id, episode: 20, title: 'Reading real code', date: '2026-11-27', time: '7:00 PM - 8:00 PM', mode: 'Online', recap: recap,
        upcoming: upcoming, registered: registered, canRegister: canRegister, attendance: attendance, lounge: lounge, speakerName: 'Sam Speaker', speakerDesignation: 'Engineer · Example Co',
      );

  Future<void> open(WidgetTester t, {ThemeMode mode = ThemeMode.light, Object? error, List<EventRow>? rows}) async {
    t.view.physicalSize = const Size(390 * 3, 844 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    api = FakeApi();
    if (rows != null) api.eventRows = rows;
    api.eventsError = error;
    api.eventDetails = {
      20: detail(
        attendance: const EventAttendance(status: 'present', minutes: 52, certificate: 'download'),
        lounge: const EventLounge(notes: 'First note.\n\nSecond note.', recordingUrl: 'https://rec.example.test/1', materials: [EventMaterial(title: 'Slides', url: 'https://s.example.test/a')]),
        recap: 'Short summary.\n\nSecond paragraph.',
      ),
    };
    opened = [];
    await t.pumpWidget(ProviderScope(
      overrides: [
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'),
        browserProvider.overrideWithValue(FakeBrowser(() => {})),
        linkOpenerProvider.overrideWithValue((u) async {
          opened.add(u);
          return true;
        }),
        ...lockOverrides(),
      ],
      child: OneApp(themeMode: mode),
    ));
    await t.pumpAndSettle();
    await t.tap(find.text('Events'));
    await t.pumpAndSettle();
  }

  testWidgets('M09 shows the board wording for every status and certificate line', (t) async {
    await open(t);
    for (final text in [
      'Events', 'Sessions you are invited to.',
      'EP 21 · Your First Open Source Contribution', 'Fri 4 Dec', 'Registered', 'Certificate: none yet',
      'EP 20 · Reading real code', 'Fri 27 Nov', 'Present · 52 min', 'Download certificate',
      'EP 19 · Testing basics', 'Partial · 22 min', 'Needs 40 min',
      'EP 18 · Git workflows', 'Pending', 'Waiting for Zoom report',
      'EP 17 · Career paths', 'Present · 34 min', 'No certificate under 40 min',
      'How attendance is counted',
    ]) {
      expect(find.text(text), findsWidgets, reason: text);
    }
    expect(find.textContaining('40 minutes or more: Present and a certificate.'), findsOneWidget);
  });

  testWidgets('M09 measured values: title 26, card title 15, date 13, certificate link blue', (t) async {
    await open(t);
    final title = t.widget<Text>(find.text('Events').first);
    expect(title.style!.fontSize, 26);
    expect(title.style!.fontWeight, FontWeight.w600);
    final card = t.widget<Text>(find.text('EP 21 · Your First Open Source Contribution'));
    expect(card.style!.fontSize, 15);
    expect(card.style!.fontWeight, FontWeight.w600);
    expect(t.widget<Text>(find.text('Fri 4 Dec')).style!.fontSize, 13);
    expect(t.widget<Text>(find.text('Fri 4 Dec')).style!.color, OneColors.light.muted);
    final link = t.widget<Text>(find.text('Download certificate'));
    expect(link.style!.color, OneColors.light.blue);
    expect(link.style!.fontWeight, FontWeight.w600);
    expect(t.getSize(find.ancestor(of: find.text('EP 21 · Your First Open Source Contribution'), matching: find.byType(OneCard)).first).width, 390 - 32);
  });

  testWidgets('empty: no sessions says so; the attendance note stays', (t) async {
    await open(t, rows: const []);
    expect(find.text('No sessions yet. New Friday sessions appear here.'), findsOneWidget);
    expect(find.text('How attendance is counted'), findsOneWidget);
  });

  testWidgets('no connection shows its card and Try again loads the list', (t) async {
    await open(t, error: const HomeUnavailable());
    expect(find.byType(LoadingScreen), findsOneWidget);
    expect(find.text('We could not reach DOS Club One'), findsOneWidget);
    api.eventsError = null;
    await t.tap(find.text('Try again'));
    await t.pumpAndSettle();
    expect(find.text('EP 21 · Your First Open Source Contribution'), findsOneWidget);
  });

  testWidgets('a session still open for registration says Register; a closed one says Closed', (t) async {
    await open(t, rows: const [
      EventRow(id: 22, episode: 22, title: 'Open one', date: '2026-12-11', upcoming: true, registered: false, canRegister: true, status: 'registered', minutes: 0, certificate: 'dash'),
      EventRow(id: 23, episode: 23, title: 'Closed one', date: '2026-12-18', upcoming: true, registered: false, canRegister: false, status: 'registered', minutes: 0, certificate: 'dash'),
    ]);
    expect(find.text('Register'), findsOneWidget);
    expect(find.text('Closed'), findsOneWidget);
    expect(find.text('Registered'), findsNothing);
  });

  testWidgets('M10: a present student sees attendance, the certificate button, recap, lounge and speaker; Back returns to the list; the bar stays', (t) async {
    await open(t);
    await t.tap(find.text('EP 20 · Reading real code'));
    await t.pumpAndSettle();
    for (final text in ['Event', 'Friday 27 Nov 2026 · Zoom', 'YOUR ATTENDANCE', '52 minutes', 'Present', 'Download certificate', 'Public recap', 'Short summary.', 'Second paragraph.', 'Attendee lounge', 'Open to you', 'Open to you · you were present', 'Speaker notes and takeaways', 'First note.', 'Recording', 'Slides', 'SPEAKER', 'Sam Speaker', 'Engineer · Example Co', 'SS']) {
      expect(find.text(text), findsWidgets, reason: text);
    }
    expect(find.text('Home'), findsOneWidget); // bottom bar still there
    await t.tap(find.text('Recording'));
    expect(opened.single.toString(), 'https://rec.example.test/1');
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    expect(find.text('Sessions you are invited to.'), findsOneWidget);
  });

  testWidgets('M10: a student who was not in the call sees the lounge closed message and no attendance card when there is none', (t) async {
    await open(t);
    api.eventDetails[20] = detail(attendance: const EventAttendance(status: 'absent', minutes: 3, certificate: 'dash'));
    await t.tap(find.text('EP 20 · Reading real code'));
    await t.pumpAndSettle();
    expect(find.text('The lounge is open to students who were in the session.'), findsOneWidget);
    expect(find.text('Absent'), findsOneWidget);
    expect(find.text('Download certificate'), findsNothing);
    expect(find.text('The recap will appear here after the session.'), findsOneWidget);
  });

  testWidgets('M10: an upcoming session lets an unregistered student register once', (t) async {
    await open(t, rows: const [EventRow(id: 22, episode: 22, title: 'Open one', date: '2026-12-11', upcoming: true, registered: false, canRegister: true, status: 'registered', minutes: 0, certificate: 'dash')]);
    api.eventDetails[22] = EventDetail(id: 22, episode: 22, title: 'Open one', date: '2026-12-11', time: null, mode: 'Online', recap: null, upcoming: true, registered: false, canRegister: true, attendance: null, lounge: null, speakerName: null, speakerDesignation: null);
    await t.tap(find.text('EP 22 · Open one'));
    await t.pumpAndSettle();
    expect(find.text('Attendee lounge'), findsNothing); // the lounge is for past sessions
    expect(find.text('To be announced'), findsOneWidget);
    api.eventDetails[22] = EventDetail(id: 22, episode: 22, title: 'Open one', date: '2026-12-11', time: null, mode: 'Online', recap: null, upcoming: true, registered: true, canRegister: false, attendance: null, lounge: null, speakerName: null, speakerDesignation: null);
    await t.tap(find.text('Register').last);
    await t.pumpAndSettle();
    expect(api.registeredEvents, [22]);
    expect(find.text('Registered'), findsOneWidget);
  });

  testWidgets('M10: a session that is not the student\'s says so', (t) async {
    await open(t);
    await t.tap(find.text('EP 19 · Testing basics')); // no detail in the fake: the server answered 404
    await t.pumpAndSettle();
    expect(find.text('This session is not available.'), findsOneWidget);
  });

  testWidgets('dark mode uses the dark tokens on Events', (t) async {
    await open(t, mode: ThemeMode.dark);
    expect(t.widget<Text>(find.text('Fri 4 Dec')).style!.color, OneColors.dark.muted);
  });
}
