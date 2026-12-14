import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/tokens.dart';
import 'package:one/screens/certifications_screen.dart';
import 'package:one/skills/certifications_models.dart';
import 'package:one/skills/tools_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Certifications on the phone (DC-317): the list, add, change, delete, and what the student is told when something goes wrong.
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
      child: MaterialApp(theme: oneTheme(Brightness.light), home: CertificationsScreen(onBack: () {})),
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
    expect(find.text('Courses and credentials'), findsOneWidget);
    expect(find.text('Cloud Practitioner · AWS'), findsOneWidget);
    expect(find.text('https://example.test/verify/abc'), findsOneWidget);
    expect(find.text('Issued Mar 2026 · Expires Mar 2029 · ID ABC-123'), findsOneWidget);
    expect(find.text('Python for Everybody · NPTEL'), findsOneWidget);
    expect(find.text('Issued Nov 2025 · No expiry'), findsOneWidget);
    final meta = t.widget<Text>(find.text('Issued Nov 2025 · No expiry')).style!;
    expect([meta.fontSize, meta.color], [12.5, c.muted]);
    expect(find.text('Add certification'), findsOneWidget);
  });

  testWidgets('empty list says what to add; at 20 there is no Add button', (t) async {
    api.certificationsData = CertificationsData(items: const [], catalog: api.certificationsData.catalog, max: 20);
    await open(t);
    expect(find.text('Add courses and certifications (e.g. NPTEL, AWS, Google, Coursera, Microsoft), ideally with a credential link.'), findsOneWidget);
    await t.pumpWidget(const SizedBox());
    api.certificationsData = CertificationsData(items: [for (var i = 0; i < 20; i++) CertificationEntry(id: 'c$i', name: 'Course $i', issuer: 'NPTEL', issueDate: null, expiryDate: null, noExpiry: false, credentialId: null, url: null, skillCodes: const [])], catalog: api.certificationsData.catalog, max: 20);
    await open(t);
    expect(find.text('You can add up to 20 here. Remove one first.'), findsOneWidget);
    expect(find.text('Add certification'), findsNothing);
  });

  testWidgets('add sends what was typed, dates as YYYY-MM-DD, and says it is done', (t) async {
    await open(t);
    await tapText(t, 'Add certification');
    final f = find.byType(TextField);
    await t.enterText(f.at(0), 'Design Basics');
    await t.enterText(f.at(1), 'Coursera');
    await t.enterText(f.at(2), 'XY-1');
    await t.enterText(f.at(3), 'https://example.test/c/xy1');
    await pick(t, 0, '9'); // Issue day
    await pick(t, 1, 'Sept'); // Issue month
    await pick(t, 2, '2026'); // Issue year
    await t.enterText(f.at(4), 'fig');
    await t.pumpAndSettle();
    await t.tap(find.textContaining('Figma', findRichText: true));
    await t.pumpAndSettle();
    await tapText(t, 'This credential does not expire');
    await tapText(t, 'Save');
    final (id, input) = api.certificationsSaved.single;
    expect(id, isNull);
    expect(input.toJson(), {'name': 'Design Basics', 'issuer': 'Coursera', 'issueDate': '2026-09-09', 'expiryDate': '', 'noExpiry': true, 'credentialId': 'XY-1', 'url': 'https://example.test/c/xy1', 'skillCodes': ['FIG']});
    expect(find.text('Added. Design Basics is on your profile.'), findsOneWidget);
  });

  testWidgets('a half-chosen date is stopped on the phone and says what to do', (t) async {
    await open(t);
    await tapText(t, 'Add certification');
    await t.enterText(find.byType(TextField).at(0), 'Design Basics');
    await pick(t, 0, '9'); // only the day
    await tapText(t, 'Save');
    expect(api.certificationsSaved, isEmpty);
    expect(find.text('Choose the day, month and year.'), findsOneWidget);
    expect(t.widget<Text>(find.text('Choose the day, month and year.')).style!.color, c.red);
    expect(find.text('Some details need fixing. Check the fields marked in red, then save again. Nothing was changed.'), findsOneWidget);
    expect(t.widget<TextField>(find.byType(TextField).at(0)).controller!.text, 'Design Basics');
  });

  testWidgets('change an entry, then delete it after a second tap that names it', (t) async {
    await open(t);
    await tapText(t, 'Edit');
    expect(find.text('EDIT CERTIFICATION'), findsOneWidget);
    expect(t.widget<TextField>(find.byType(TextField).at(2)).controller!.text, 'ABC-123');
    await t.enterText(find.byType(TextField).at(2), 'ABC-999');
    await tapText(t, 'Save');
    final (id, input) = api.certificationsSaved.single;
    expect(id, 'c1');
    expect([input.issueDate, input.expiryDate, input.credentialId], ['2026-03-15', '2029-03-15', 'ABC-999']);
    expect(find.text('Saved. Your changes to Cloud Practitioner are on your profile.'), findsOneWidget);
    await tapText(t, 'Edit');
    await tapText(t, 'Delete this certification');
    expect(find.text('Delete Cloud Practitioner?'), findsOneWidget);
    expect(api.certificationsDeleted, isEmpty);
    await tapText(t, 'Delete');
    expect(api.certificationsDeleted, ['c1']);
    expect(find.text('Deleted. Cloud Practitioner is removed from your profile.'), findsOneWidget);
  });

  testWidgets('every kind of failure says what happened, why and what to do; field messages show under the field', (t) async {
    final cases = <(ItemSaveResult, String, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.fields, fields: {'expiryDate': 'Expiry is before issue date'}), 'Not saved', 'Some details need fixing. Check the fields marked in red, then save again. Nothing was changed.'),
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
      expect(t.widget<TextField>(find.byType(TextField).at(0)).controller!.text, 'Cloud Practitioner', reason: 'the form keeps what was typed');
      if (result.fields.isNotEmpty) expect(t.widget<Text>(find.text('Expiry is before issue date')).style!.color, c.red);
    }
  });

  testWidgets('a delete that fails says Not deleted', (t) async {
    api.toolResult = const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    await open(t);
    await tapText(t, 'Edit');
    await tapText(t, 'Delete this certification');
    await tapText(t, 'Delete');
    expect(find.text('Not deleted'), findsOneWidget);
  });

  testWidgets('the Certifications row on Skills My profile opens this screen', (t) async {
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
    await t.ensureVisible(find.text('Courses and credentials'));
    await t.tap(find.text('Courses and credentials'));
    await t.pumpAndSettle();
    expect(find.text('Add certification'), findsOneWidget);
  });
}
