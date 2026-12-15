import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/tokens.dart';
import 'package:one/skills/tools_models.dart';
import 'package:one/screens/tools_screen.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Key skills and tools on the phone (DC-312): the list, add, change, delete, and what the student is told when something goes wrong.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  final c = OneColors.light;
  late FakeApi api;

  setUp(() => api = FakeApi());

  Future<void> open(WidgetTester t) async {
    t.view.physicalSize = const Size(390 * 3, 6000);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    await t.pumpWidget(ProviderScope(
      overrides: [apiProvider.overrideWithValue(api), sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1')],
      child: MaterialApp(theme: oneTheme(Brightness.light), home: ToolsScreen(onBack: () {})),
    ));
    await t.pumpAndSettle();
  }

  Future<void> tapText(WidgetTester t, String text) async {
    await t.ensureVisible(find.text(text).first);
    await t.tap(find.text(text).first);
    await t.pumpAndSettle();
  }

  testWidgets('the list reads like the web list, with the board-style numbers', (t) async {
    await open(t);
    expect(find.text('Key skills & tools'), findsWidgets);
    expect(find.text('Languages, frameworks and tools'), findsOneWidget);
    expect(find.textContaining('Python', findRichText: true), findsOneWidget);
    expect(find.textContaining('v3.12', findRichText: true), findsOneWidget);
    expect(find.text('18 month(s) · last used 2026'), findsOneWidget);
    expect(find.text('Learning'), findsOneWidget);
    expect(find.text('Edit'), findsNWidgets(2));
    final h = t.widget<Text>(find.text('Key skills & tools').first).style!;
    expect([h.fontSize, h.fontWeight], [18, FontWeight.w600]);
    final line = t.widget<Text>(find.text('18 month(s) · last used 2026')).style!;
    expect([line.fontSize, line.color], [12.5, c.muted]);
    expect(find.text('Add skill / tool'), findsOneWidget);
  });

  testWidgets('an empty list says what to add; at the limit there is no Add button', (t) async {
    api.toolItems = [];
    await open(t);
    expect(find.textContaining("Add languages, frameworks and tools you've used"), findsOneWidget);
    await t.pumpWidget(const SizedBox());
    api.toolItems = [for (var i = 0; i < 30; i++) ToolItem(id: 't$i', name: 'Tool $i', version: null, experienceMonths: 0, lastUsedYear: null)];
    await open(t);
    expect(find.text('You can add up to 30 here. Remove one first.'), findsOneWidget);
    expect(find.text('Add skill / tool'), findsNothing);
  });

  testWidgets('add sends what was typed and then tells the student it is done', (t) async {
    await open(t);
    await tapText(t, 'Add skill / tool');
    await t.enterText(find.byType(TextField).at(0), 'Rust');
    await t.enterText(find.byType(TextField).at(1), '1.80');
    await t.enterText(find.byType(TextField).at(2), '6');
    await t.enterText(find.byType(TextField).at(3), '2026');
    await tapText(t, 'Save');
    final (id, input) = api.toolsSaved.single;
    expect(id, isNull);
    expect([input.name, input.version, input.experienceMonths, input.lastUsedYear], ['Rust', '1.80', '6', '2026']);
    expect(find.text('Added. Rust is on your profile.'), findsOneWidget);
    expect(find.text('Add skill / tool'), findsOneWidget); // back on the list
  });

  testWidgets('change a tool, then delete it after a second tap that names it', (t) async {
    await open(t);
    await tapText(t, 'Edit'); // the first Edit
    expect(find.text('Edit skill / tool'.toUpperCase()), findsOneWidget);
    await t.enterText(find.byType(TextField).at(2), '24');
    await tapText(t, 'Save');
    expect(api.toolsSaved.single.$1, 't1');
    expect(find.text('Saved. Your changes to Python are on your profile.'), findsOneWidget);
    await tapText(t, 'Edit');
    await tapText(t, 'Delete this skill / tool');
    expect(find.text('Delete Python?'), findsOneWidget);
    expect(find.text('It is removed from your profile.'), findsOneWidget);
    expect(api.toolsDeleted, isEmpty); // nothing happens on the first tap
    await tapText(t, 'Delete');
    expect(api.toolsDeleted, ['t1']);
    expect(find.text('Deleted. Python is removed from your profile.'), findsOneWidget);
  });

  testWidgets('every kind of failure says what happened, why and what to do', (t) async {
    final cases = <(ItemSaveResult, String, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.fields, fields: {'name': 'Already added'}), 'Not saved', 'Some details need fixing. Check the fields marked in red, then save again. Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'You can add up to 30 here. Remove one first.'), 'Not saved', 'You can add up to 30 here. Remove one first. Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.session), 'Your session ended', 'Nothing was saved. Sign in again, then try once more.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Not saved', 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'Not saved', 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, title, body) in cases) {
      api = FakeApi()..toolResult = result;
      await t.pumpWidget(const SizedBox()); // a fresh screen for each case
      await open(t);
      await tapText(t, 'Add skill / tool');
      await t.enterText(find.byType(TextField).at(0), 'Git');
      await tapText(t, 'Save');
      expect(find.text(title), findsWidgets, reason: body);
      expect(find.text(body), findsOneWidget, reason: body);
      expect(find.text('Save'), findsOneWidget, reason: 'the form stays open so nothing typed is lost');
      expect(t.widget<TextField>(find.byType(TextField).at(0)).controller!.text, 'Git');
    }
  });

  testWidgets('a field message shows under its field in red', (t) async {
    api.toolResult = const ItemSaveResult(ok: false, failure: ItemFailure.fields, fields: {'name': 'Already added'});
    await open(t);
    await tapText(t, 'Add skill / tool');
    await t.enterText(find.byType(TextField).at(0), 'Python');
    await tapText(t, 'Save');
    expect(t.widget<Text>(find.text('Already added')).style!.color, c.red);
  });

  testWidgets('a delete that fails says Not deleted', (t) async {
    api.toolResult = const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    await open(t);
    await tapText(t, 'Edit');
    await tapText(t, 'Delete this skill / tool');
    await tapText(t, 'Delete');
    expect(find.text('Not deleted'), findsOneWidget);
    expect(find.text('We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'), findsOneWidget);
  });

  testWidgets('the Tools row on Skills My profile opens this screen', (t) async {
    t.view.physicalSize = const Size(390 * 3, 6000);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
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
    await t.ensureVisible(find.text('Tools'));
    await t.tap(find.text('Tools'));
    await t.pumpAndSettle();
    expect(find.text('Languages, frameworks and tools'), findsOneWidget);
  });
}
