import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/tokens.dart';
import 'package:one/screens/education_screen.dart';
import 'package:one/skills/education_models.dart';
import 'package:one/skills/tools_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Education on the phone (DC-315): the list, add, change, delete, and what the student is told when something goes wrong.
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
      child: MaterialApp(theme: oneTheme(Brightness.light), home: EducationScreen(onBack: () {})),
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
    expect(find.text('Class 10, Class 12, degree'), findsOneWidget);
    expect(find.text('Graduation (UG) · Sample College of Engineering'), findsOneWidget);
    expect(find.text('B.E. · Computer Science · Anna University · Ongoing · 8.4/10'), findsOneWidget);
    expect(find.text('Class 12 · Sample Higher Secondary School'), findsOneWidget);
    expect(find.text('State Board · 2025 · 91.5%'), findsOneWidget);
    final hint = t.widget<Text>(find.text('State Board · 2025 · 91.5%')).style!;
    expect([hint.fontSize, hint.color], [12.5, c.muted]);
    expect(find.text('Add education'), findsOneWidget);
  });

  testWidgets('empty list says what to add; at 8 there is no Add button', (t) async {
    api.educationData = EducationData(items: const [], levels: api.educationData.levels, gradings: api.educationData.gradings, max: 8);
    await open(t);
    expect(find.text('Add your Class 10, Class 12 (or Diploma) and your degree, as job portals ask for all three.'), findsOneWidget);
    await t.pumpWidget(const SizedBox());
    final e = api.educationData.levels; // reuse names
    api.educationData = EducationData(items: [for (var i = 0; i < 8; i++) EducationItem(id: 'e$i', level: 'OTHER', institution: 'School $i', board: null, course: null, specialization: null, medium: null, startYear: null, endYear: null, ongoing: false, gradingSystem: 'PASS', score: null)], levels: e, gradings: api.educationData.gradings, max: 8);
    await open(t);
    expect(find.text('You can add up to 8 here. Remove one first.'), findsOneWidget);
    expect(find.text('Add education'), findsNothing);
  });

  testWidgets('add sends what was typed and says it is done', (t) async {
    await open(t);
    await tapText(t, 'Add education');
    final f = find.byType(TextField);
    await pick(t, 0, 'Class 10');
    await t.enterText(f.at(0), 'Sample School');
    await t.enterText(f.at(1), 'CBSE');
    await pick(t, 1, '2019'); // Start year, from a list
    await pick(t, 2, '2021'); // End / passing year, from a list
    await t.enterText(f.at(5), '88.5'); // Score
    await tapText(t, 'Save');
    final (id, input) = api.educationSaved.single;
    expect(id, isNull);
    expect(input.level, 'CLASS_10');
    expect(input.institution, 'Sample School');
    expect(input.board, 'CBSE');
    expect([input.startYear, input.endYear, input.score], ['2019', '2021', '88.5']);
    expect(input.gradingSystem, 'PERCENTAGE');
    expect(input.ongoing, false);
    expect(find.text('Added. Class 10 at Sample School is on your profile.'), findsOneWidget);
  });

  testWidgets('labels and placeholders follow the level; the fields stay the same (DC-323)', (t) async {
    await open(t);
    await tapText(t, 'Add education');
    await pick(t, 0, 'Class 10');
    for (final x in ['School', 'Board', 'Course (optional)', 'Main subjects (optional)', 'e.g. Matriculation', 'e.g. Maths and Science']) {
      expect(find.textContaining(x, findRichText: true), findsWidgets, reason: x);
    }
    await pick(t, 0, 'Class 12');
    expect(find.textContaining('Group / stream (optional)', findRichText: true), findsWidgets);
    expect(find.text('e.g. Science, Commerce'), findsWidgets);
    await pick(t, 0, 'Graduation (UG)');
    for (final x in ['College / institute', 'Board / university', 'Course / degree', 'Specialisation', 'e.g. B.E.', 'e.g. Anna University']) {
      expect(find.textContaining(x, findRichText: true), findsWidgets, reason: x);
    }
    await pick(t, 0, 'Post-graduation (PG)');
    expect(find.text('e.g. M.E., MBA'), findsWidgets);
  });

  testWidgets('years stop at this year; a future passing year needs Currently studying (DC-323)', (t) async {
    await open(t);
    await tapText(t, 'Add education');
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
    expect((await years(1)).first, '$now');
    expect((await years(2)).first, '$now');
    await tapText(t, 'Currently studying');
    expect((await years(2)).first, '${now + 8}');
  });

  testWidgets('moving the start past the passing year clears it and says why (DC-323)', (t) async {
    await open(t);
    await tapText(t, 'Add education');
    await pick(t, 1, '2019');
    await pick(t, 2, '2021');
    await pick(t, 1, '2023');
    expect(find.textContaining('End / passing year was cleared because it was before the new start.'), findsOneWidget);
    await tapText(t, 'Save');
    expect(api.educationSaved.single.$2.endYear, '');
  });

  testWidgets('"Currently studying" is sent as true', (t) async {
    await open(t);
    await tapText(t, 'Add education');
    await t.enterText(find.byType(TextField).at(0), 'Sample College');
    await tapText(t, 'Currently studying');
    await tapText(t, 'Save');
    expect(api.educationSaved.single.$2.ongoing, true);
  });

  testWidgets('change an entry, then delete it after a second tap that names it', (t) async {
    await open(t);
    await tapText(t, 'Edit');
    expect(find.text('EDIT EDUCATION'), findsOneWidget);
    expect(t.widget<TextField>(find.byType(TextField).at(0)).controller!.text, 'Sample College of Engineering');
    await t.enterText(find.byType(TextField).at(0), 'Sample Institute');
    await tapText(t, 'Save');
    expect(api.educationSaved.single.$1, 'e1');
    expect(find.text('Saved. Your changes to Graduation (UG) at Sample Institute are on your profile.'), findsOneWidget);
    await tapText(t, 'Edit');
    await tapText(t, 'Delete this education');
    expect(find.text('Delete Graduation (UG) at Sample College of Engineering?'), findsOneWidget);
    expect(api.educationDeleted, isEmpty);
    await tapText(t, 'Delete');
    expect(api.educationDeleted, ['e1']);
    expect(find.text('Deleted. Graduation (UG) at Sample College of Engineering is removed from your profile.'), findsOneWidget);
  });

  testWidgets('every kind of failure says what happened, why and what to do; field messages show under the field', (t) async {
    final cases = <(ItemSaveResult, String, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.fields, fields: {'score': "Score can't be more than 10"}), 'Not saved', 'Some details need fixing. Check the fields marked in red, then save again. Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'You can add up to 8 here. Remove one first.'), 'Not saved', 'You can add up to 8 here. Remove one first. Nothing was changed.'),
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
      expect(t.widget<TextField>(find.byType(TextField).at(0)).controller!.text, 'Sample College of Engineering', reason: 'the form keeps what was typed');
      if (result.fields.isNotEmpty) expect(t.widget<Text>(find.text("Score can't be more than 10")).style!.color, c.red);
    }
  });

  testWidgets('a delete that fails says Not deleted', (t) async {
    api.toolResult = const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    await open(t);
    await tapText(t, 'Edit');
    await tapText(t, 'Delete this education');
    await tapText(t, 'Delete');
    expect(find.text('Not deleted'), findsOneWidget);
  });

  testWidgets('the Education row on Skills My profile opens this screen', (t) async {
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
    await t.ensureVisible(find.text('Degree, college, year'));
    await t.tap(find.text('Degree, college, year'));
    await t.pumpAndSettle();
    expect(find.text('Class 10, Class 12, degree'), findsOneWidget);
  });
}
