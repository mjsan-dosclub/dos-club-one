import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/tokens.dart';
import 'package:one/screens/about_screen.dart';
import 'package:one/skills/tools_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Headline and summary on the phone (DC-320): the list, add, change, delete, and what the student is told when something goes wrong.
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
      child: MaterialApp(theme: oneTheme(Brightness.light), home: AboutScreen(onBack: () {})),
    ));
    await t.pumpAndSettle();
  }

  Future<void> tapText(WidgetTester t, String text) async {
    await t.ensureVisible(find.text(text).first);
    await t.tap(find.text(text).first);
    await t.pumpAndSettle();
  }

  testWidgets('shows both fields filled in, with the web labels, counters and hints', (t) async {
    await open(t);
    expect(find.text('Your one-line pitch and summary'), findsOneWidget);
    expect(find.text('Resume headline'), findsOneWidget);
    expect(find.text('Profile summary'), findsOneWidget);
    expect(find.text('40/250 · e.g. "Final-year CSE student skilled in Python, cloud and DevOps"'), findsOneWidget);
    expect(find.text("40/2000 · Who you are, what you're good at, what you're looking for. 150+ characters"), findsOneWidget);
    final f = find.byType(TextField);
    expect(t.widget<TextField>(f.at(0)).controller!.text, 'Final-year CSE student skilled in Python');
    expect(t.widget<TextField>(f.at(1)).controller!.text, 'I build small tools for my college club.');
    expect(find.text('Save headline & summary'), findsOneWidget);
  });

  testWidgets('the counters follow what is typed', (t) async {
    await open(t);
    await t.enterText(find.byType(TextField).at(0), 'Hi');
    await t.pumpAndSettle();
    expect(find.textContaining('2/250 ·'), findsOneWidget);
  });

  testWidgets('save sends both texts and says it is done; empty text is sent as empty', (t) async {
    await open(t);
    await t.enterText(find.byType(TextField).at(0), 'Cloud and DevOps learner');
    await t.enterText(find.byType(TextField).at(1), '');
    await tapText(t, 'Save headline & summary');
    expect(api.aboutSaved.single.toJson(), {'headline': 'Cloud and DevOps learner', 'summary': ''});
    expect(find.text('Saved. Your headline and summary are on your profile.'), findsOneWidget);
  });

  testWidgets('every kind of failure says what happened, why and what to do; field messages show under the field', (t) async {
    final cases = <(ItemSaveResult, String, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.fields, fields: {'headline': 'Too long', 'summary': 'Too long as well'}), 'Not saved', 'Some details need fixing. Check the fields marked in red, then save again. Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'Check your text'), 'Not saved', 'Check your text Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.session), 'Your session ended', 'Nothing was saved. Sign in again, then try once more.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Not saved', 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'Not saved', 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, title, body) in cases) {
      api = FakeApi()..toolResult = result;
      await t.pumpWidget(const SizedBox());
      await open(t);
      await t.enterText(find.byType(TextField).at(0), 'Cloud learner');
      await tapText(t, 'Save headline & summary');
      expect(find.text(title), findsWidgets, reason: body);
      expect(find.text(body), findsOneWidget, reason: body);
      expect(t.widget<TextField>(find.byType(TextField).at(0)).controller!.text, 'Cloud learner', reason: 'the form keeps what was typed');
      if (result.fields.isNotEmpty) {
        expect(t.widget<Text>(find.text('Too long')).style!.color, c.red);
        expect(find.text('Too long as well'), findsOneWidget);
      }
    }
  });

  testWidgets('the Headline & summary row on Skills My profile opens this screen', (t) async {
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
    await t.ensureVisible(find.text('Your one-line pitch and summary'));
    await t.tap(find.text('Your one-line pitch and summary'));
    await t.pumpAndSettle();
    expect(find.text('Save headline & summary'), findsOneWidget);
  });
}
