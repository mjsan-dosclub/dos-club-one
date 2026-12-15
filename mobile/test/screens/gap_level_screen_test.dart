import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/theme.dart';
import 'package:one/screens/gap_level_screen.dart';
import 'package:one/skills/skills_controller.dart';
import 'package:one/skills/skills_models.dart';
import 'package:one/skills/tools_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Updating one skill gap of the career plan on the phone (DC-325).
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  late FakeApi api;
  late int backs;
  late ProviderContainer box;
  setUp(() {
    api = FakeApi();
    backs = 0;
  });

  const levels = [CareerLevel(n: 1, name: 'Beginner'), CareerLevel(n: 2, name: 'Basic'), CareerLevel(n: 3, name: 'Intermediate'), CareerLevel(n: 4, name: 'Advanced'), CareerLevel(n: 5, name: 'Expert'), CareerLevel(n: 6, name: 'Master')];
  const gap = GapLine(code: 'XLS', name: 'Excel', needed: 'Advanced', you: 'Beginner', neededLevel: 4, youLevel: 1);

  Future<void> open(WidgetTester t) async {
    t.view.physicalSize = const Size(390 * 3, 9000);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    await t.pumpWidget(ProviderScope(
      overrides: [apiProvider.overrideWithValue(api), sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1')],
      child: MaterialApp(theme: oneTheme(Brightness.light), home: GapLevelScreen(gap: gap, levels: levels, onBack: () => backs++)),
    ));
    box = ProviderScope.containerOf(t.element(find.byType(GapLevelScreen)));
    await t.pumpAndSettle();
  }

  Future<void> tapText(WidgetTester t, String text) async {
    await t.ensureVisible(find.text(text).first);
    await t.tap(find.text(text).first);
    await t.pumpAndSettle();
  }

  Future<void> pick(WidgetTester t, String label) async {
    await t.tap(find.byType(PopupMenuButton<int>).first);
    await t.pumpAndSettle();
    await t.tap(find.text(label).last);
    await t.pumpAndSettle();
  }

  testWidgets('says what the role needs and starts at the level the student has now', (t) async {
    await open(t);
    expect(find.text('Update Excel'), findsWidgets);
    expect(find.text('The role needs Advanced. Choose the level you have today.'), findsOneWidget);
    expect(find.text('Beginner'), findsWidgets);
    expect(find.text('Save level'), findsOneWidget);
  });

  testWidgets('saving sends the skill and the new level, then goes back to Career plan with a line saying so (DC-350)', (t) async {
    await open(t);
    await pick(t, 'Advanced');
    await tapText(t, 'Save level');
    expect(api.levelsSaved.single, ('XLS', 4));
    expect(backs, 1);
    expect(box.read(skillsNoticeProvider), 'Saved. Your level for Excel is now Advanced.');
  });

  testWidgets('a failed save stays on the screen and does not go back', (t) async {
    await open(t);
    api.toolResult = const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    await pick(t, 'Advanced');
    await tapText(t, 'Save level');
    expect(backs, 0);
    expect(box.read(skillsNoticeProvider), isNull);
  });

  testWidgets('"None yet" is level 0', (t) async {
    await open(t);
    await pick(t, 'None yet');
    await tapText(t, 'Save level');
    expect(api.levelsSaved.single, ('XLS', 0));
  });

  testWidgets('every kind of failure says what happened, why and what to do', (t) async {
    final cases = <(ItemSaveResult, String, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'Level must be 0 to 6'), 'Not saved', 'Level must be 0 to 6 Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.session), 'Your session ended', 'Nothing was saved. Sign in again, then try once more.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Not saved', 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'Not saved', 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, title, body) in cases) {
      api = FakeApi()..toolResult = result;
      await t.pumpWidget(const SizedBox());
      await open(t);
      await pick(t, 'Expert');
      await tapText(t, 'Save level');
      expect(find.text(title), findsWidgets, reason: body);
      expect(find.text(body), findsOneWidget, reason: body);
      expect(find.text('Expert'), findsWidgets, reason: 'the chosen level stays after a failure');
    }
  });
}
