import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/tokens.dart';
import 'package:one/screens/personal_screen.dart';
import 'package:one/skills/personal_models.dart';
import 'package:one/skills/tools_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Personal details on the phone (DC-319): the records, the fields, saving, and what the student is told when something goes wrong.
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
      child: MaterialApp(theme: oneTheme(Brightness.light), home: PersonalScreen(onBack: () {})),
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

  testWidgets('shows the DOS Club records as text, and the fields filled in', (t) async {
    await open(t);
    expect(find.text('Name, contact, location'), findsOneWidget);
    for (final v in ['Meena Ramesh', 'meena.r@college.example.test', '9000000091', 'Sample College of Engineering', 'B.E. · CSE', '2029']) {
      expect(find.text(v), findsOneWidget);
    }
    expect(find.text("These come from DOS Club's records. Ask your coordinator to correct them."), findsOneWidget);
    final f = find.byType(TextField);
    expect([for (var i = 0; i < 5; i++) t.widget<TextField>(f.at(i)).controller!.text], ['Chennai', 'Tamil Nadu', 'Madurai', 'English', 'Tamil']);
    expect(find.text('Female'), findsOneWidget);
    expect(find.text('Save personal details'), findsOneWidget);
  });

  testWidgets('a student with no languages starts with English, as on the web', (t) async {
    api.personalData = PersonalData(genders: api.personalData.genders, records: api.personalData.records, gender: null, dateOfBirth: null, city: null, state: null, hometown: null, languages: const []);
    await open(t);
    expect(find.text('Not specified'), findsOneWidget);
    expect(t.widget<TextField>(find.byType(TextField).at(3)).controller!.text, 'English');
  });

  testWidgets('save sends what is on the form, the date as YYYY-MM-DD, and says it is done', (t) async {
    await open(t);
    await pick(t, 0, 'Other');
    await pick(t, 3, '2005');
    await t.enterText(find.byType(TextField).at(0), 'Coimbatore');
    await t.enterText(find.byType(TextField).at(2), '');
    await tapText(t, 'Write'); // English Write off... (first Write box)
    await tapText(t, 'Save personal details');
    final input = api.personalSaved.single;
    expect(input.toJson(), {
      'gender': 'OTHER',
      'dateOfBirth': '2005-06-15',
      'city': 'Coimbatore',
      'state': 'Tamil Nadu',
      'hometown': '',
      'languages': [
        {'name': 'English', 'read': true, 'write': false, 'speak': true},
        {'name': 'Tamil', 'read': true, 'write': false, 'speak': true},
      ],
    });
    expect(find.text('Saved. Your personal details are on your profile.'), findsOneWidget);
  });

  testWidgets('add a language, drop a blank one, remove one, and stop at 10', (t) async {
    await open(t);
    await tapText(t, 'Add language');
    await tapText(t, 'Add language'); // a second one, left blank
    await t.enterText(find.byType(TextField).at(5), 'Hindi');
    await tapText(t, 'Remove'); // removes English (first row)
    await tapText(t, 'Save personal details');
    expect([for (final l in api.personalSaved.single.languages) l.name], ['Tamil', 'Hindi']);
    expect(api.personalSaved.single.languages.last.toJson(), {'name': 'Hindi', 'read': true, 'write': false, 'speak': true});
    for (var i = 0; i < 7; i++) {
      await tapText(t, 'Add language');
    }
    expect(find.text('Add language'), findsNothing);
    expect(find.text('You can add up to 10 here. Remove one first.'), findsOneWidget);
  });

  testWidgets('a half-chosen date is stopped on the phone and says what to do', (t) async {
    api.personalData = PersonalData(genders: api.personalData.genders, records: api.personalData.records, gender: null, dateOfBirth: null, city: null, state: null, hometown: null, languages: const []);
    await open(t);
    await pick(t, 1, '9'); // only the day
    await tapText(t, 'Save personal details');
    expect(api.personalSaved, isEmpty);
    expect(find.text('Choose the day, month and year.'), findsOneWidget);
    expect(t.widget<Text>(find.text('Choose the day, month and year.')).style!.color, c.red);
    expect(find.text('Some details need fixing. Check the fields marked in red, then save again. Nothing was changed.'), findsOneWidget);
  });

  testWidgets('every kind of failure says what happened, why and what to do; field messages show under the field', (t) async {
    final cases = <(ItemSaveResult, String, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.fields, fields: {'dateOfBirth': 'Age looks wrong', 'languages.0.name': 'Language needs at least 2 characters'}), 'Not saved', 'Some details need fixing. Check the fields marked in red, then save again. Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'Check your date of birth'), 'Not saved', 'Check your date of birth Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.session), 'Your session ended', 'Nothing was saved. Sign in again, then try once more.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Not saved', 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'Not saved', 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, title, body) in cases) {
      api = FakeApi()..toolResult = result;
      await t.pumpWidget(const SizedBox());
      await open(t);
      await t.enterText(find.byType(TextField).at(0), 'Salem');
      await tapText(t, 'Save personal details');
      expect(find.text(title), findsWidgets, reason: body);
      expect(find.text(body), findsOneWidget, reason: body);
      expect(t.widget<TextField>(find.byType(TextField).at(0)).controller!.text, 'Salem', reason: 'the form keeps what was typed');
      if (result.fields.isNotEmpty) {
        expect(t.widget<Text>(find.text('Age looks wrong')).style!.color, c.red);
        expect(t.widget<Text>(find.text('Language needs at least 2 characters')).style!.color, c.red);
      }
    }
  });

  testWidgets('the Personal details row on Skills My profile opens this screen', (t) async {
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
    await t.ensureVisible(find.text('Name, contact, location'));
    await t.tap(find.text('Name, contact, location'));
    await t.pumpAndSettle();
    expect(find.text('Save personal details'), findsOneWidget);
  });
}
