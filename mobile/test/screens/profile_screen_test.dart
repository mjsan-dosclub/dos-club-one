import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/core/fields.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/profile/profile_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Board M30 (My profile), DC-293.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late FakeApi api;

  Future<void> open(WidgetTester t, {ThemeMode mode = ThemeMode.light, FakeApi? fake}) async {
    t.view.physicalSize = const Size(390 * 3, 2200 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    api = fake ?? FakeApi();
    await t.pumpWidget(ProviderScope(
      overrides: [apiProvider.overrideWithValue(api), sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'), browserProvider.overrideWithValue(FakeBrowser(() => {})), ...lockOverrides()],
      child: OneApp(themeMode: mode),
    ));
    await t.pumpAndSettle();
    await t.tap(find.text('More'));
    await t.pumpAndSettle();
    await t.tap(find.text('My profile').last);
    await t.pumpAndSettle();
  }

  testWidgets('M30 shows the title, every field with its hint and the save button', (t) async {
    await open(t);
    for (final text in ['My profile', 'Your details. They appear on your certificates and Passport.', 'Full name', 'Meena Ramesh', 'Changes go through Super Admin.', 'Email', 'meena.r@example.test', 'From your sign-in account. Cannot be changed.', 'Mobile number', 'Optional. Used for session reminders.', 'College', 'Sample College of Engineering', 'Year of study', '2nd year', 'Passing-out year', '2030', 'Locked after you register.', 'Degree', 'B.E.', 'Department', 'Computer Science and Engineering', 'LinkedIn profile', 'GitHub profile', 'Send me session reminders on WhatsApp.', 'optional', 'Save changes']) {
      expect(find.textContaining(text), findsWidgets, reason: text);
    }
    expect(find.text('Missing details'.toUpperCase()), findsNothing, reason: 'both links are filled in');
  });

  testWidgets('M30 measured values: title 26, field box 46 high with radius 12, button 46 high', (t) async {
    await open(t);
    expect(t.widget<Text>(find.text('My profile').last).style!.fontSize, 26);
    final box = t.getSize(find.byType(OneReadBox).first);
    expect(box.height, greaterThanOrEqualTo(46));
    expect(t.getSize(find.widgetWithText(OneButton, 'Save changes')).height, 46);
    final deco = t.widget<Container>(find.descendant(of: find.byType(OneReadBox).first, matching: find.byType(Container)).first).decoration as BoxDecoration;
    expect(deco.borderRadius, BorderRadius.circular(12));
    expect(deco.border!.top.color, OneColors.light.border);
  });

  testWidgets('with LinkedIn missing the Missing details card shows and Add now moves to the empty field', (t) async {
    final f = FakeApi()..profileData = const ProfileData(name: 'Meena Ramesh', email: 'm@example.test', mobile: '9000000001', college: 'C', yearOfStudy: '2nd year', passOutYear: 2030, degree: 'B.E.', department: 'CSE', linkedinUrl: null, githubUrl: 'https://github.com/example', whatsappOptIn: false);
    await open(t, fake: f);
    expect(find.text('MISSING DETAILS'), findsOneWidget);
    expect(find.text('Add your LinkedIn'), findsOneWidget);
    expect(find.text('It is required. Open My profile to add it.'), findsOneWidget);
    await t.tap(find.text('Add now'));
    await t.pumpAndSettle();
    expect(t.widget<TextField>(find.byType(TextField).at(1)).focusNode?.hasFocus ?? false, isTrue);
  });

  testWidgets('Save changes sends mobile, links and the WhatsApp choice, then says so', (t) async {
    await open(t);
    await t.enterText(find.byType(TextField).at(0), '9000000002');
    await t.tap(find.text('Send me session reminders on WhatsApp.'));
    await t.pumpAndSettle();
    await t.tap(find.text('Save changes'));
    await t.pumpAndSettle();
    expect(api.saved.single.mobile, '9000000002');
    expect(api.saved.single.whatsappOptIn, isTrue);
    expect(api.saved.single.linkedinUrl, 'https://linkedin.com/in/example');
    expect(find.text('Saved'), findsOneWidget);
  });

  testWidgets('GitHub is optional: no star, says Optional, and an empty GitHub is saved without Missing details', (t) async {
    final f = FakeApi()..profileData = const ProfileData(name: 'Meena Ramesh', email: 'm@example.test', mobile: '9000000001', college: 'C', yearOfStudy: '2nd year', passOutYear: 2030, degree: 'B.E.', department: 'CSE', linkedinUrl: 'https://linkedin.com/in/x', githubUrl: null, whatsappOptIn: false);
    await open(t, fake: f);
    expect(find.text('MISSING DETAILS'), findsNothing);
    expect(find.text('Optional.'), findsOneWidget);
    expect(find.textContaining('GitHub profile *'), findsNothing);
    await t.tap(find.text('Save changes'));
    await t.pumpAndSettle();
    expect(f.saved.single.githubUrl, '');
    expect(find.text('Saved'), findsOneWidget);
  });

  testWidgets('a field the server refuses shows its message in red under the field', (t) async {
    final f = FakeApi()..saveResult = const ProfileSaveResult(ok: false, fields: {'mobile': 'This mobile number is already used by another student. Ask your college admin to check it.'});
    await open(t, fake: f);
    await t.tap(find.text('Save changes'));
    await t.pumpAndSettle();
    final msg = find.text('This mobile number is already used by another student. Ask your college admin to check it.');
    expect(msg, findsOneWidget);
    expect(t.widget<Text>(msg).style!.color, OneColors.light.red);
    expect(find.text('Saved'), findsNothing);
  });

  testWidgets('a number that is not 10 digits is refused before anything is sent', (t) async {
    await open(t);
    await t.enterText(find.byType(TextField).at(0), '12345');
    await t.tap(find.text('Save changes'));
    await t.pumpAndSettle();
    expect(find.text('Enter a 10-digit mobile number'), findsOneWidget);
    expect(api.saved, isEmpty);
  });

  testWidgets('an unreachable server says so and the load error offers a retry; Back returns to More', (t) async {
    final f = FakeApi()..saveResult = const ProfileSaveResult(ok: false, unreachable: true);
    await open(t, fake: f);
    await t.tap(find.text('Save changes'));
    await t.pumpAndSettle();
    expect(find.text('Could not save. Check your connection and try again.'), findsOneWidget);
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    expect(find.text('Sign out'), findsOneWidget);
  });

  testWidgets('a profile that cannot be loaded shows the offline card with Try again', (t) async {
    await open(t, fake: FakeApi()..profileError = const HomeUnavailable());
    expect(find.text('Try again'), findsOneWidget);
  });

  testWidgets('dark mode uses the dark tokens', (t) async {
    await open(t, mode: ThemeMode.dark);
    expect(t.widget<Text>(find.text('Changes go through Super Admin.')).style!.color, OneColors.dark.muted);
  });
}
