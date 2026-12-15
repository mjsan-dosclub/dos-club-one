import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/tokens.dart';
import 'package:one/screens/projects_screen.dart';
import 'package:one/skills/projects_models.dart';
import 'package:one/skills/tools_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Projects on the phone (DC-314): the list, add, change, delete, and what the student is told when something goes wrong.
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
      child: MaterialApp(theme: oneTheme(Brightness.light), home: ProjectsScreen(onBack: () {})),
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
    expect(find.text('Projects'), findsWidgets);
    expect(find.text('What you built'), findsOneWidget);
    expect(find.textContaining('College event portal', findRichText: true), findsOneWidget);
    expect(find.textContaining('Academic', findRichText: true), findsOneWidget);
    expect(find.text('Backend developer · Jun 2026 – Sept 2026'), findsOneWidget);
    expect(find.text('https://github.com/example/portal'), findsOneWidget);
    expect(find.text('Python'), findsOneWidget);
    final meta = t.widget<Text>(find.text('Backend developer · Jun 2026 – Sept 2026')).style!;
    expect([meta.fontSize, meta.color], [12.5, c.muted]);
    expect(find.text('Add project'), findsOneWidget);
  });

  test('an ongoing project reads "Present"; no start reads empty', () {
    expect(projectRange('2026-06', null), 'Jun 2026 – Present');
    expect(projectRange(null, null), '');
  });

  testWidgets('empty list says what to add; at 10 there is no Add button', (t) async {
    api.projectsData = ProjectsData(items: const [], types: api.projectsData.types, catalog: api.projectsData.catalog, max: 10);
    await open(t);
    expect(find.text('Projects show what you can actually do. Add at least two, with a GitHub or demo link.'), findsOneWidget);
    await t.pumpWidget(const SizedBox());
    api.projectsData = ProjectsData(items: [for (var i = 0; i < 10; i++) ProjectItem(id: 'p$i', title: 'Project $i', description: 'Something I built number $i.', url: null, skillCodes: const [], projectType: 'PERSONAL', role: null, startMonth: null, endMonth: null)], types: api.projectsData.types, catalog: api.projectsData.catalog, max: 10);
    await open(t);
    expect(find.text('You can add up to 10 projects. Remove one first.'), findsOneWidget);
    expect(find.text('Add project'), findsNothing);
  });

  testWidgets('projects: dates stop at this month and an earlier finish is cleared with a reason (DC-323)', (t) async {
    await open(t);
    await tapText(t, 'Add project');
    final now = DateTime.now().toUtc().add(const Duration(hours: 5, minutes: 30)).year;
    Future<List<String>> years(int nth) async {
      await t.ensureVisible(find.byType(PopupMenuButton<String>).at(nth));
      await t.tap(find.byType(PopupMenuButton<String>).at(nth));
      await t.pumpAndSettle();
      final out = [for (final w in t.widgetList<PopupMenuItem<String>>(find.byType(PopupMenuItem<String>))) (w.value ?? '')];
      await t.tapAt(const Offset(5, 5));
      await t.pumpAndSettle();
      return out.where((v) => v.length == 4).toList();
    }
    expect((await years(2)).first, '$now'); // Started: nothing later than this year
    expect((await years(4)).first, '$now'); // Finished: the same
    await pick(t, 1, 'Sept');
    await pick(t, 2, '2024');
    await pick(t, 3, 'Jan');
    await pick(t, 4, '2025');
    expect((await years(4)).last, '2024'); // Finished starts at the start year
    await pick(t, 2, '2026');
    expect(find.textContaining('Finished was cleared because it was before the new start.'), findsOneWidget);
  });

  testWidgets('add sends what was typed, months as YYYY-MM, and says it is done', (t) async {
    await open(t);
    await tapText(t, 'Add project');
    final f = find.byType(TextField);
    await t.enterText(f.at(0), 'Weather app');
    await t.enterText(f.at(1), 'Team lead');
    await t.enterText(f.at(2), 'https://github.com/example/weather');
    await t.enterText(f.at(3), 'A small weather app that I built with two friends.');
    await pick(t, 1, 'Mar'); // Started: month
    await pick(t, 2, '2026'); // Started: year
    await pick(t, 0, 'Personal'); // Type
    await t.enterText(f.at(4), 'fig');
    await t.pumpAndSettle();
    await t.tap(find.textContaining('Figma', findRichText: true));
    await t.pumpAndSettle();
    await tapText(t, 'Save');
    final (id, input) = api.projectsSaved.single;
    expect(id, isNull);
    expect(input.toJson(), {'title': 'Weather app', 'projectType': 'PERSONAL', 'role': 'Team lead', 'url': 'https://github.com/example/weather', 'startMonth': '2026-03', 'endMonth': '', 'description': 'A small weather app that I built with two friends.', 'skillCodes': ['FIG']});
    expect(find.text('Added. Weather app is on your profile.'), findsOneWidget);
  });

  testWidgets('change a project, then delete it after a second tap that names it', (t) async {
    await open(t);
    await tapText(t, 'Edit');
    expect(find.text('EDIT PROJECT'), findsOneWidget);
    await t.enterText(find.byType(TextField).at(0), 'College events portal');
    await tapText(t, 'Save');
    expect(api.projectsSaved.single.$1, 'p1');
    expect(find.text('Saved. Your changes to College events portal are on your profile.'), findsOneWidget);
    await tapText(t, 'Edit');
    await tapText(t, 'Delete this project');
    expect(find.text('Delete College event portal?'), findsOneWidget);
    expect(api.projectsDeleted, isEmpty);
    await tapText(t, 'Delete');
    expect(api.projectsDeleted, ['p1']);
    expect(find.text('Deleted. College event portal is removed from your profile.'), findsOneWidget);
  });

  testWidgets('every kind of failure says what happened, why and what to do; field messages show under the field', (t) async {
    final cases = <(ItemSaveResult, String, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.fields, fields: {'endMonth': 'End is before start'}), 'Not saved', 'Some details need fixing. Check the fields marked in red, then save again. Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'You can add up to 10 projects. Remove one first.'), 'Not saved', 'You can add up to 10 projects. Remove one first. Nothing was changed.'),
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
      expect(t.widget<TextField>(find.byType(TextField).at(0)).controller!.text, 'College event portal', reason: 'the form keeps what was typed');
      if (result.fields.isNotEmpty) expect(t.widget<Text>(find.text('End is before start')).style!.color, c.red);
    }
  });

  testWidgets('a delete that fails says Not deleted', (t) async {
    api.toolResult = const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    await open(t);
    await tapText(t, 'Edit');
    await tapText(t, 'Delete this project');
    await tapText(t, 'Delete');
    expect(find.text('Not deleted'), findsOneWidget);
  });

  testWidgets('the Projects row on Skills My profile opens this screen', (t) async {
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
    await t.ensureVisible(find.text('What you built'));
    await t.tap(find.text('What you built'));
    await t.pumpAndSettle();
    expect(find.text('Add project'), findsOneWidget);
  });
}
