import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/screens/target_role_screen.dart';
import 'package:one/skills/tools_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Target role on the phone (DC-325): search with job words, pick one, save or clear it, and what the student is told when something goes wrong.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  final c = OneColors.light;
  late FakeApi api;

  setUp(() => api = FakeApi());

  Future<void> open(WidgetTester t) async {
    t.view.physicalSize = const Size(390 * 3, 9000);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    await t.pumpWidget(ProviderScope(
      overrides: [apiProvider.overrideWithValue(api), sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1')],
      child: MaterialApp(theme: oneTheme(Brightness.light), home: TargetRoleScreen(onBack: () {})),
    ));
    await t.pumpAndSettle();
  }

  Future<void> tapText(WidgetTester t, String text) async {
    await t.ensureVisible(find.text(text).first);
    await t.tap(find.text(text).first);
    await t.pumpAndSettle();
  }

  Future<void> type(WidgetTester t, String q) async {
    await t.enterText(find.byType(TextField).first, q);
    await t.pump(const Duration(milliseconds: 400));
    await t.pumpAndSettle();
  }

  testWidgets('shows the role now set, the search hint and the first roles', (t) async {
    await open(t);
    expect(find.text("The job you're aiming for"), findsOneWidget);
    expect(find.text('Software Engineer'), findsWidgets);
    expect(find.text('Clear target role'), findsOneWidget);
    expect(find.text('Search with job words, e.g. developer, tester, data, cloud. Pick one.'), findsOneWidget);
    for (final r in ['QA / SDET Engineer', 'UX Designer', 'Quality', 'Design']) {
      expect(find.text(r), findsOneWidget, reason: r);
    }
    expect(t.widget<OneButton>(find.widgetWithText(OneButton, 'Save role')).onPressed, isNull, reason: 'nothing new chosen yet');
  });

  testWidgets('typing job words searches after a short pause and shows what matches', (t) async {
    await open(t);
    await type(t, 'tester');
    expect(api.targetRoleQueries.last, 'tester');
    expect(find.text('QA / SDET Engineer'), findsOneWidget);
    expect(find.text('UX Designer'), findsNothing);
  });

  testWidgets('a search with no match says what to do', (t) async {
    await open(t);
    await type(t, 'zzzz');
    expect(find.text('No role matches "zzzz". Try another job word, for example developer or tester.'), findsOneWidget);
  });

  testWidgets('pick a role, save it and say it is done', (t) async {
    await open(t);
    await tapText(t, 'QA / SDET Engineer');
    expect(find.text('Chosen'), findsOneWidget);
    await tapText(t, 'Save role');
    expect(api.targetRoleSaved, ['r2']);
    expect(find.text('Saved. Your target role is QA / SDET Engineer.'), findsOneWidget);
  });

  testWidgets('the role already set cannot be saved again', (t) async {
    await open(t);
    await tapText(t, 'Software Engineer');
    expect(t.widget<OneButton>(find.widgetWithText(OneButton, 'Save role')).onPressed, isNull);
  });

  testWidgets('clearing the target role sends null and says so', (t) async {
    await open(t);
    await tapText(t, 'Clear target role');
    expect(api.targetRoleSaved, [null]);
    expect(find.text('Saved. You have no target role now.'), findsOneWidget);
  });

  testWidgets('every kind of failure says what happened, why and what to do, and keeps the pick', (t) async {
    final cases = <(ItemSaveResult, String, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'Choose an active role'), 'Not saved', 'Choose an active role Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.session), 'Your session ended', 'Nothing was saved. Sign in again, then try once more.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Not saved', 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'Not saved', 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, title, body) in cases) {
      api = FakeApi()..toolResult = result;
      await t.pumpWidget(const SizedBox());
      await open(t);
      await tapText(t, 'UX Designer');
      await tapText(t, 'Save role');
      expect(find.text(title), findsWidgets, reason: body);
      expect(find.text(body), findsOneWidget, reason: body);
      expect(find.text('Chosen'), findsOneWidget, reason: 'the pick stays after a failure');
    }
    expect(c.red, isNotNull);
  });
}
