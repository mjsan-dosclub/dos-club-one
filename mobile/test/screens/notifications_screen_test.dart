import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/core/links.dart';
import 'package:one/core/tokens.dart';
import 'package:one/notifications/notifications_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Board M13 (Notifications), DC-299, and the bell badge of board M09.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late FakeApi api;
  final now = DateTime.now().toUtc();
  String ago(Duration d) => now.subtract(d).toIso8601String();
  NotesData three() => NotesData(count: 3, items: [
        NoteItem(id: 'a', kind: 'SESSION_DONE', title: 'Your certificate for EP 20 is ready', body: 'Download it or add it to LinkedIn.', createdAt: DateTime.parse(ago(const Duration(hours: 2)))),
        NoteItem(id: 'b', kind: 'SESSION_DONE', title: 'EP 21 starts Friday at 7 PM', body: 'You are registered. Your join link is in your email.', createdAt: DateTime.parse(ago(const Duration(days: 1, hours: 1)))),
        NoteItem(id: 'c', kind: 'SESSION_DONE', title: 'Another device used your account', body: 'We signed you out of the older device.', createdAt: DateTime.parse(ago(const Duration(minutes: 5)))),
      ]);

  Future<void> start(WidgetTester t, {ThemeMode mode = ThemeMode.light, void Function(FakeApi)? setup}) async {
    t.view.physicalSize = const Size(390 * 3, 2400);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    api = FakeApi();
    setup?.call(api);
    await t.pumpWidget(ProviderScope(
      overrides: [
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'),
        browserProvider.overrideWithValue(FakeBrowser(() => {})),
        linkOpenerProvider.overrideWithValue((u) async => true),
        ...lockOverrides(),
      ],
      child: OneApp(themeMode: mode),
    ));
    await t.pumpAndSettle();
  }

  Future<void> viaMore(WidgetTester t) async {
    await t.tap(find.text('More'));
    await t.pumpAndSettle();
    await t.tap(find.text('Notifications').last);
    await t.pumpAndSettle();
  }

  testWidgets('the bell shows the count and opens Notifications; More says how many are new', (t) async {
    await start(t, setup: (a) => a.notesData = three());
    expect(find.text('3'), findsOneWidget);
    expect(find.bySemanticsLabel('Notifications, 3 new'), findsOneWidget);
    await t.tap(find.bySemanticsLabel('Notifications, 3 new'));
    await t.pumpAndSettle();
    expect(find.text('Everything that needs your attention.'), findsOneWidget);
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    await t.tap(find.text('More'));
    await t.pumpAndSettle();
    expect(find.text('3 new'), findsOneWidget);
  });

  testWidgets('M13 lists the notes with their age and the five reach rows', (t) async {
    await start(t, setup: (a) => a.notesData = three());
    await viaMore(t);
    for (final text in [
      'Notifications', 'Everything that needs your attention.', 'Your certificate for EP 20 is ready', 'Download it or add it to LinkedIn.', 'EP 21 starts Friday at 7 PM', 'Another device used your account',
      '2h', '1d', '5m', 'Clear all', 'How we reach you', 'Session reminder, 1 day before', 'Join link, 1 hour before', 'Certificate ready', 'Chapter ending, 7 days before', 'Security alerts', 'Alerts that protect your account cannot be turned off.',
    ]) {
      expect(find.text(text), findsWidgets, reason: text);
    }
    expect(find.text('EMAIL'.toLowerCase().replaceFirst('e', 'E')), findsNWidgets(4));
    expect(find.text('Always on'), findsOneWidget);
    expect(t.widget<Text>(find.text('Everything that needs your attention.')).style!.fontSize, 13.5);
  });

  testWidgets('Clear all empties the list and the bell count', (t) async {
    await start(t, setup: (a) => a.notesData = three());
    await viaMore(t);
    await t.tap(find.text('Clear all'));
    await t.pumpAndSettle();
    expect(api.notesCleared, 1);
    expect(find.text('You are all caught up. New roles, skills and session notes appear here.'), findsOneWidget);
    expect(find.text('Clear all'), findsNothing);
    expect(find.text('3'), findsNothing);
  });

  testWidgets('Clear all that fails says so and keeps the list', (t) async {
    await start(t, setup: (a) {
      a.notesData = three();
      a.notesClearOk = false;
    });
    await viaMore(t);
    await t.tap(find.text('Clear all'));
    await t.pumpAndSettle();
    expect(find.text('We could not clear them. Please try again.'), findsOneWidget);
    expect(find.text('Your certificate for EP 20 is ready'), findsOneWidget);
  });

  testWidgets('with none the empty line shows and the bell has no badge', (t) async {
    await start(t);
    expect(find.bySemanticsLabel('Notifications'), findsWidgets);
    await viaMore(t);
    expect(find.text('You are all caught up. New roles, skills and session notes appear here.'), findsOneWidget);
    expect(find.text('Clear all'), findsNothing);
  });

  testWidgets('a list that cannot be loaded shows the offline card; Back returns', (t) async {
    await start(t, setup: (a) => a.notesError = const HomeUnavailable());
    await viaMore(t);
    expect(find.text('Try again'), findsOneWidget);
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    expect(find.text('Certificates'), findsOneWidget);
  });

  testWidgets('dark mode uses the dark tokens', (t) async {
    await start(t, mode: ThemeMode.dark, setup: (a) => a.notesData = three());
    await viaMore(t);
    expect(t.widget<Text>(find.text('Everything that needs your attention.')).style!.color, OneColors.dark.muted);
  });
}
