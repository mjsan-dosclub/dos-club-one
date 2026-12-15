import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/tokens.dart';
import 'package:one/screens/skill_levels_screen.dart';
import 'package:one/skills/skill_levels_models.dart';
import 'package:one/skills/tools_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Skills with levels on the phone (DC-313): the list, update a level, add a skill, and what the student is told when something goes wrong.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  final c = OneColors.light;
  late FakeApi api;

  setUp(() => api = FakeApi());

  void size(WidgetTester t) {
    t.view.physicalSize = const Size(390 * 3, 6000);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
  }

  Future<void> open(WidgetTester t) async {
    size(t);
    await t.pumpWidget(ProviderScope(
      overrides: [apiProvider.overrideWithValue(api), sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1')],
      child: MaterialApp(theme: oneTheme(Brightness.light), home: SkillLevelsScreen(onBack: () {})),
    ));
    await t.pumpAndSettle();
  }

  Future<void> tapText(WidgetTester t, String text) async {
    await t.ensureVisible(find.text(text).first);
    await t.tap(find.text(text).first);
    await t.pumpAndSettle();
  }

  Future<void> pickLevel(WidgetTester t, String label) async {
    await t.tap(find.byType(PopupMenuButton<int>));
    await t.pumpAndSettle();
    await t.tap(find.text(label).last);
    await t.pumpAndSettle();
  }

  testWidgets('the list shows each level by name, and a verified level with a check', (t) async {
    await open(t);
    expect(find.text('Skill levels'), findsWidgets);
    expect(find.text('Verified: Proficient ✓ · You: Working'), findsOneWidget);
    expect(find.text('You: Beginner'), findsOneWidget);
    final line = t.widget<Text>(find.text('You: Beginner')).style!;
    expect([line.fontSize, line.color], [12.5, c.muted]);
    expect(find.text('Add skill'), findsOneWidget);
  });

  testWidgets('an empty list says what to do', (t) async {
    api.levelsData = SkillLevelsData(levels: api.levelsData.levels, skills: const [], catalog: api.levelsData.catalog);
    await open(t);
    expect(find.text('You have not rated any skills yet. Add one and choose your level.'), findsOneWidget);
  });

  testWidgets('update a level: saves the number and says it is done', (t) async {
    await open(t);
    await tapText(t, 'Edit');
    expect(find.text('UPDATE SKILL'), findsOneWidget);
    await pickLevel(t, 'Advanced');
    await tapText(t, 'Save level');
    expect(api.levelsSaved, [('PY', 5)]);
    expect(find.text('Saved. Your level for Python is on your profile.'), findsOneWidget);
  });

  testWidgets('add a skill: search by name, skills already rated are left out, then choose the level', (t) async {
    await open(t);
    await tapText(t, 'Add skill');
    await t.enterText(find.byType(TextField), 'p');
    await t.pumpAndSettle();
    expect(find.textContaining('Programming', findRichText: true), findsNothing); // Python is already rated
    await t.enterText(find.byType(TextField), 'fig');
    await t.pumpAndSettle();
    await t.tap(find.textContaining('Figma', findRichText: true));
    await t.pumpAndSettle();
    await pickLevel(t, 'Beginner');
    await tapText(t, 'Save level');
    expect(api.levelsSaved, [('FIG', 2)]);
  });

  testWidgets('a search with no match says so', (t) async {
    await open(t);
    await tapText(t, 'Add skill');
    await t.enterText(find.byType(TextField), 'zzz');
    await t.pumpAndSettle();
    expect(find.text('No skill matches "zzz". Try another word.'), findsOneWidget);
  });

  testWidgets('failures say what happened, why and what to do; the form stays open', (t) async {
    final cases = <(ItemSaveResult, String, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'Unknown or retired skill(s): FIG'), 'Not saved', 'Unknown or retired skill(s): FIG Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.session), 'Your session ended', 'Nothing was saved. Sign in again, then try once more.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Not saved', 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'Not saved', 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, title, body) in cases) {
      api = FakeApi()..toolResult = result;
      await t.pumpWidget(const SizedBox());
      await open(t);
      await tapText(t, 'Edit');
      await pickLevel(t, 'Expert');
      await tapText(t, 'Save level');
      expect(find.text(title), findsWidgets, reason: body);
      expect(find.text(body), findsOneWidget, reason: body);
      expect(find.text('Save level'), findsOneWidget);
    }
  });

  testWidgets('the Skills row on My profile opens this screen', (t) async {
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
    await t.ensureVisible(find.text('Skills and levels from the ontology'));
    await t.tap(find.text('Skills and levels from the ontology'));
    await t.pumpAndSettle();
    expect(find.text('Choose the level you have today'), findsOneWidget);
  });
}
