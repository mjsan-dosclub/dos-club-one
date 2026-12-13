import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/auth_models.dart';
import 'package:one/core/fields.dart';
import 'package:one/core/links.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/registration/registration_models.dart';
import 'package:one/screens/registration_screen.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Board M03 (First-time registration), DC-306: wording, style numbers from the board HTML, saving and the errors the server sends back.
class _FirstTimeAuth extends AuthController {
  @override
  AuthState build() => const AuthState(AuthStatus.signedIn, me: Me(id: 'm1', name: 'Meena Ramesh', email: 'meena.r@gmail.com'), firstTime: true);
  @override
  Future<void> restore() async {}
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  final c = OneColors.light;

  late FakeApi api;
  var done = 0;

  Future<void> open(WidgetTester t) async {
    t.view.physicalSize = const Size(390 * 3, 8000);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    done = 0;
    await t.pumpWidget(ProviderScope(
      overrides: [
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'),
      ],
      child: MaterialApp(theme: oneTheme(Brightness.light), home: RegistrationScreen(onDone: () => done++, onBack: () {})),
    ));
    await t.pumpAndSettle();
  }

  TextStyle style(WidgetTester t, String text) => t.widget<Text>(find.text(text).first).style!;

  setUp(() => api = FakeApi());

  testWidgets('M03 shows the board wording and its numbers', (t) async {
    await open(t);
    for (final text in [
      'Your details', 'Tell us about yourself', 'We need this once. It appears on your certificates, so check the spelling.', 'FIRST-TIME REGISTRATION · ONE TIME ONLY',
      'You can confirm this once. Later changes go through Super Admin.', 'For session reminders.', 'Select year', 'Pre-filled when your college invited you.', 'Sample College of Engineering',
      'From your sign-in account. Cannot be changed.', 'meena.r@gmail.com', 'Send me session reminders on WhatsApp.', 'optional', 'Save and continue',
    ]) {
      expect(find.text(text, findRichText: true), findsWidgets, reason: text);
    }
    expect(find.text('10-digit number'), findsOneWidget);
    expect(find.textContaining('I am 18 or older and consent to Descience Open Source Club', findRichText: true), findsOneWidget);
    expect(find.textContaining('required', findRichText: true), findsWidgets);
    final h = style(t, 'Tell us about yourself');
    expect([h.fontSize, h.fontWeight, h.letterSpacing], [26, FontWeight.w600, -0.52]);
    final sub = style(t, 'We need this once. It appears on your certificates, so check the spelling.');
    expect([sub.fontSize, sub.height, sub.color], [13.5, 1.5, c.muted]);
    final hint = style(t, 'For session reminders.');
    expect([hint.fontSize, hint.color], [12, c.muted]);
    expect(t.widgetList<OneCard>(find.byType(OneCard)).first.padding, 18);
    expect(t.getSize(find.widgetWithText(OneButton, 'Save and continue')).height, greaterThanOrEqualTo(46));
    final labelBox = t.widget<OneField>(find.byType(OneField).first);
    expect([labelBox.label, labelBox.required], ['Full name as on your certificate', true]);
  });

  testWidgets('the department list follows the chosen degree', (t) async {
    await open(t);
    await t.tap(find.text('Select degree'));
    await t.pumpAndSettle();
    await t.tap(find.text('B.Sc.').last);
    await t.pumpAndSettle();
    await t.tap(find.text('Select department'));
    await t.pumpAndSettle();
    expect(find.text('Physics'), findsOneWidget);
    expect(find.text('Computer Science'), findsNothing);
  });

  testWidgets('Save and continue sends what was typed and moves on', (t) async {
    await open(t);
    await t.enterText(find.byType(TextField).at(1), '9000000011');
    await t.tap(find.text('Select year'));
    await t.pumpAndSettle();
    await t.tap(find.text('2nd year').last);
    await t.pumpAndSettle();
    await t.tap(find.text('Select degree'));
    await t.pumpAndSettle();
    await t.tap(find.text('B.E.').last);
    await t.pumpAndSettle();
    await t.tap(find.text('Select department'));
    await t.pumpAndSettle();
    await t.tap(find.text('Computer Science').last);
    await t.pumpAndSettle();
    await t.enterText(find.byType(TextField).at(2), '2025');
    await t.enterText(find.byType(TextField).at(3), '2029');
    await t.tap(find.text('Send me session reminders on WhatsApp.'));
    await t.tap(find.textContaining('I am 18 or older', findRichText: true));
    await t.pump();
    await t.ensureVisible(find.text('Save and continue'));
    await t.tap(find.text('Save and continue'));
    await t.pumpAndSettle();
    final sent = api.registered.single;
    expect([sent.fullName, sent.mobile, sent.yearOfStudy, sent.courseStartYear, sent.passOutYear, sent.degreeId, sent.departmentId, sent.whatsappOptIn, sent.consent], ['Meena Ramesh', '9000000011', '2nd year', 2025, 2029, 'd1', 'p1', true, true]);
    expect(done, 1);
  });

  testWidgets('the server\'s field messages show under the fields and nothing moves on', (t) async {
    api.registerResult = const RegistrationResult(ok: false, errors: {'mobile': 'Enter a 10-digit mobile number', 'consent': 'Please confirm to continue'});
    await open(t);
    await t.ensureVisible(find.text('Save and continue'));
    await t.tap(find.text('Save and continue'));
    await t.pumpAndSettle();
    expect(find.text('Enter a 10-digit mobile number'), findsOneWidget);
    expect(find.text('Please confirm to continue'), findsOneWidget);
    expect(style(t, 'Enter a 10-digit mobile number').color, c.red);
    expect(done, 0);
  });

  testWidgets('a locked year of study and passing-out year are shown, not asked', (t) async {
    api.registrationFormData = const RegistrationFormOpen(
      fullName: 'Meena Ramesh', college: 'Sample College of Engineering', collegeLocked: true, email: 'meena.r@gmail.com', mobile: '', years: ['1st year'],
      lockedYearOfStudy: '2nd year', courseStartYear: null, passOutYear: 2029, lockedPassOutYear: 2029, degrees: [], departments: [], links: {},
    );
    await open(t);
    expect(find.text('Taken from your payment on OSF. You cannot change it here.'), findsOneWidget);
    expect(find.text('You cannot change this after you register. It decides your price.'), findsOneWidget);
    expect(find.text('Select year'), findsNothing);
  });

  testWidgets('a student signed in for the first time sees M03 before the app', (t) async {
    t.view.physicalSize = const Size(390 * 3, 8000);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    await t.pumpWidget(ProviderScope(
      overrides: [
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'),
        browserProvider.overrideWithValue(FakeBrowser(() => {})),
        linkOpenerProvider.overrideWithValue((u) async => true),
        authProvider.overrideWith(_FirstTimeAuth.new),
        ...lockOverrides(),
      ],
      child: const OneApp(themeMode: ThemeMode.light),
    ));
    await t.pumpAndSettle();
    expect(find.text('Tell us about yourself'), findsOneWidget);
    expect(find.text('Home'), findsNothing);
  });
}
