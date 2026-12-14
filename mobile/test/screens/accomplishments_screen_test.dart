import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/tokens.dart';
import 'package:one/screens/accomplishments_screen.dart';
import 'package:one/skills/accomplishments_models.dart';
import 'package:one/skills/tools_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Accomplishments on the phone (DC-318): the list, add, change, delete, and what the student is told when something goes wrong.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  final c = OneColors.light;
  late FakeApi api;

  setUp(() => api = FakeApi());

  void size(WidgetTester t) {
    t.view.physicalSize = const Size(390 * 3, 9000);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
  }

  Future<void> open(WidgetTester t) async {
    size(t);
    await t.pumpWidget(ProviderScope(
      overrides: [apiProvider.overrideWithValue(api), sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1')],
      child: MaterialApp(theme: oneTheme(Brightness.light), home: AccomplishmentsScreen(onBack: () {})),
    ));
    await t.pumpAndSettle();
  }

  Future<void> tapText(WidgetTester t, String text) async {
    await t.ensureVisible(find.text(text).first);
    await t.tap(find.text(text).first);
    await t.pumpAndSettle();
  }

  Future<void> pick(WidgetTester t, int nth, String label) async {
    await t.ensureVisible(find.byType(PopupMenuButton<String>).at(nth));
    await t.tap(find.byType(PopupMenuButton<String>).at(nth));
    await t.pumpAndSettle();
    await t.tap(find.text(label).last);
    await t.pumpAndSettle();
  }

  testWidgets('the list reads like the web list', (t) async {
    await open(t);
    expect(find.text('Awards and achievements'), findsOneWidget);
    expect(find.textContaining('Winner, Smart India Hackathon 2026', findRichText: true), findsOneWidget);
    expect(find.textContaining('Hackathon / competition', findRichText: true), findsOneWidget);
    expect(find.text('https://example.test/sih'), findsOneWidget);
    expect(find.text('Ministry of Education · Sept 2026'), findsOneWidget);
    expect(find.text('Led a team of six to build a bus tracking app.'), findsOneWidget);
    final meta = t.widget<Text>(find.text('Ministry of Education · Sept 2026')).style!;
    expect([meta.fontSize, meta.color], [12.5, c.muted]);
    expect(find.text('Add accomplishment'), findsOneWidget);
  });

  testWidgets('empty list says what to add; at 20 there is no Add button', (t) async {
    api.accomplishmentsData = AccomplishmentsData(items: const [], types: api.accomplishmentsData.types, max: 20);
    await open(t);
    expect(find.text('Awards, hackathons, papers, open-source contributions, club or volunteer leadership all count.'), findsOneWidget);
    await t.pumpWidget(const SizedBox());
    api.accomplishmentsData = AccomplishmentsData(items: [for (var i = 0; i < 20; i++) AccomplishmentEntry(id: 'a$i', type: 'OTHER', title: 'Thing $i', issuer: null, date: null, url: null, description: null)], types: api.accomplishmentsData.types, max: 20);
    await open(t);
    expect(find.text('You can add up to 20 here. Remove one first.'), findsOneWidget);
    expect(find.text('Add accomplishment'), findsNothing);
  });

  testWidgets('add sends what was typed, the date as YYYY-MM-DD, and says it is done', (t) async {
    await open(t);
    await tapText(t, 'Add accomplishment');
    expect(find.text('Choose…'), findsOneWidget);
    final f = find.byType(TextField);
    await pick(t, 0, 'Publication / paper');
    await t.enterText(f.at(0), 'Paper on bus routing');
    await t.enterText(f.at(1), 'IEEE');
    await t.enterText(f.at(2), 'https://example.test/paper');
    await t.enterText(f.at(3), 'Accepted at a student conference.');
    await pick(t, 1, '3'); // day
    await pick(t, 2, 'Feb'); // month
    await pick(t, 3, '2026'); // year
    await tapText(t, 'Save');
    final (id, input) = api.accomplishmentsSaved.single;
    expect(id, isNull);
    expect(input.toJson(), {'type': 'PUBLICATION', 'title': 'Paper on bus routing', 'issuer': 'IEEE', 'date': '2026-02-03', 'url': 'https://example.test/paper', 'description': 'Accepted at a student conference.'});
    expect(find.text('Added. Paper on bus routing is on your profile.'), findsOneWidget);
  });

  testWidgets('a half-chosen date is stopped on the phone and says what to do', (t) async {
    await open(t);
    await tapText(t, 'Add accomplishment');
    await t.enterText(find.byType(TextField).at(0), 'Paper on bus routing');
    await pick(t, 1, '3'); // only the day
    await tapText(t, 'Save');
    expect(api.accomplishmentsSaved, isEmpty);
    expect(find.text('Choose the day, month and year.'), findsOneWidget);
    expect(t.widget<Text>(find.text('Choose the day, month and year.')).style!.color, c.red);
    expect(t.widget<TextField>(find.byType(TextField).at(0)).controller!.text, 'Paper on bus routing');
  });

  testWidgets('change an entry, then delete it after a second tap that names it', (t) async {
    await open(t);
    await tapText(t, 'Edit');
    expect(find.text('EDIT ACCOMPLISHMENT'), findsOneWidget);
    await t.enterText(find.byType(TextField).at(1), 'Government of India');
    await tapText(t, 'Save');
    final (id, input) = api.accomplishmentsSaved.single;
    expect(id, 'a1');
    expect([input.type, input.date, input.issuer], ['HACKATHON', '2026-09-12', 'Government of India']);
    expect(find.text('Saved. Your changes to Winner, Smart India Hackathon 2026 are on your profile.'), findsOneWidget);
    await tapText(t, 'Edit');
    await tapText(t, 'Delete this accomplishment');
    expect(find.text('Delete Winner, Smart India Hackathon 2026?'), findsOneWidget);
    expect(api.accomplishmentsDeleted, isEmpty);
    await tapText(t, 'Delete');
    expect(api.accomplishmentsDeleted, ['a1']);
    expect(find.text('Deleted. Winner, Smart India Hackathon 2026 is removed from your profile.'), findsOneWidget);
  });

  testWidgets('every kind of failure says what happened, why and what to do; field messages show under the field', (t) async {
    final cases = <(ItemSaveResult, String, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.fields, fields: {'type': 'Choose a type'}), 'Not saved', 'Some details need fixing. Check the fields marked in red, then save again. Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'You can add up to 20 here. Remove one first.'), 'Not saved', 'You can add up to 20 here. Remove one first. Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.session), 'Your session ended', 'Nothing was saved. Sign in again, then try once more.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Not saved', 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'Not saved', 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, title, body) in cases) {
      api = FakeApi()..toolResult = result;
      await t.pumpWidget(const SizedBox());
      await open(t);
      await tapText(t, 'Edit');
      await tapText(t, 'Save');
      expect(find.text(title), findsWidgets, reason: body);
      expect(find.text(body), findsOneWidget, reason: body);
      expect(t.widget<TextField>(find.byType(TextField).at(0)).controller!.text, 'Winner, Smart India Hackathon 2026', reason: 'the form keeps what was typed');
      if (result.fields.isNotEmpty) expect(t.widget<Text>(find.text('Choose a type')).style!.color, c.red);
    }
  });

  testWidgets('a delete that fails says Not deleted', (t) async {
    api.toolResult = const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    await open(t);
    await tapText(t, 'Edit');
    await tapText(t, 'Delete this accomplishment');
    await tapText(t, 'Delete');
    expect(find.text('Not deleted'), findsOneWidget);
  });

  testWidgets('the Accomplishments row on Skills My profile opens this screen', (t) async {
    size(t);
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
    await t.tap(find.text('Skills').last);
    await t.pumpAndSettle();
    await t.ensureVisible(find.text('My profile'));
    await t.tap(find.text('My profile'));
    await t.pumpAndSettle();
    await t.ensureVisible(find.text('Awards and achievements'));
    await t.tap(find.text('Awards and achievements'));
    await t.pumpAndSettle();
    expect(find.text('Add accomplishment'), findsOneWidget);
  });
}
