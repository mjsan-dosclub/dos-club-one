import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/core/links.dart';
import 'package:one/core/tokens.dart';
import 'package:one/passport/passport_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';
import 'package:one/renewal/in_app_renewal.dart';

/// Board M25 (Passport), DC-296.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late FakeApi api;
  late List<Uri> opened;

  Future<void> open(WidgetTester t, {ThemeMode mode = ThemeMode.light, void Function(FakeApi)? setup, bool renewal = true}) async {
    t.view.physicalSize = const Size(390 * 3, 3000 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    api = FakeApi();
    setup?.call(api);
    opened = [];
    await t.pumpWidget(ProviderScope(
      overrides: [
        inAppRenewalProvider.overrideWithValue(renewal),
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'),
        browserProvider.overrideWithValue(FakeBrowser(() => {})),
        linkOpenerProvider.overrideWithValue((u) async {
          opened.add(u);
          return true;
        }),
        ...lockOverrides(),
      ],
      child: OneApp(themeMode: mode),
    ));
    await t.pumpAndSettle();
    await t.tap(find.text('More'));
    await t.pumpAndSettle();
    await t.tap(find.text('Passport').last);
    await t.pumpAndSettle();
  }

  PassportData copy(PassportData d, {bool? canDownload, List<String>? missing, List<PassportSession>? sessions}) => PassportData(
        status: d.status, renewUrl: d.renewUrl, passportId: d.passportId, statusUrl: d.statusUrl, name: d.name, line: d.line, memberSince: d.memberSince, sessions: sessions ?? d.sessions,
        certificates: d.certificates, skills: d.skills, certs: d.certs, hackathons: d.hackathons, missing: missing ?? d.missing, canDownload: canDownload ?? d.canDownload);

  testWidgets('M25 shows the board wording and the member data', (t) async {
    await open(t);
    for (final text in [
      'Passport', 'Your verified record. Download it as a PDF to share.', 'Meena Ramesh', 'Sample College of Engineering · B.E. Computer Science and Engineering · 3rd year', 'Active', 'PASSPORT ID', 'DOSCLUB-PASS-7K4Q-9M2X',
      'Member since 4 Dec 2026', 'Download PDF', 'Open public status page', 'Sessions attended', 'each one has a certificate', 'Certificates', 'one per session of 40+ min', 'Skills', '1 verified, 1 self', 'Hackathons', 'from Accomplishments',
      'Sessions', 'Only sessions with a certificate', 'EP 20 · Reading real code', 'Present', 'Showing 4 of 5', 'Load 20 more', 'Each one shows its source', 'Python', 'Verified by DOS Club', 'Self-reported', 'Skills → My profile',
      'One per session of 40 minutes or more', 'Sample Speaker, Software Engineer', 'From Skills → My profile → Accomplishments', 'Sample Hackathon One', 'Backend, took part · Dec 2026',
    ]) {
      expect(find.text(text), findsWidgets, reason: text);
    }
    expect(find.textContaining('Anyone who scans the QR code'), findsOneWidget);
    expect(find.textContaining('Fri 27 Nov'), findsOneWidget);
    expect(find.text('EP 13 · Testing basics'), findsNothing, reason: 'only 4 sessions until Load 20 more');
    expect(t.widget<Text>(find.text('Passport').last).style!.fontSize, 26);
    await t.tap(find.text('Load 20 more'));
    await t.pumpAndSettle();
    expect(find.text('EP 13 · Testing basics'), findsOneWidget);
    expect(find.text('Showing 5 of 5'), findsOneWidget);
    expect(find.text('Load 20 more'), findsNothing);
  });

  testWidgets('Download PDF asks for a link and opens it; the status page opens inside the app (DC-335)', (t) async {
    await open(t);
    await t.tap(find.text('Download PDF'));
    await t.pumpAndSettle();
    expect(api.passportFileAsked, 1);
    expect(opened.single.toString(), contains('/api/mobile/passport-file'));
    final n = opened.length;
    await t.tap(find.text('Open public status page'));
    await t.pumpAndSettle();
    expect(opened.length, n, reason: 'no browser opens');
    expect(api.passportStatusAsked, 1);
    for (final x in ['Passport check', 'Shows whether a DOS Club passport is still valid.', 'Active', 'This passport is valid', 'The student is a current member of DOS Club.', 'PASSPORT ID', 'DOSCLUB-PASS-7K4Q-9M2X', 'ISSUED', '4 Dec 2026', 'This page shows no name and no personal data.']) {
      expect(find.text(x), findsOneWidget, reason: x);
    }
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    expect(find.text('Open public status page'), findsOneWidget);
  });

  testWidgets('the status page shows Expired and Deactivated in the web wording, and an unreachable server offers a retry', (t) async {
    for (final (status, head, text) in [('expired', 'This passport has expired', 'The chapter term has ended.'), ('deactivated', 'This passport is no longer valid', 'The membership behind it has ended.')]) {
      await t.pumpWidget(const SizedBox());
      await open(t, setup: (a) => a.passportStatusInfo = PassportStatusInfo(status: status, passportId: 'DOSCLUB-PASS-7K4Q-9M2X', issuedAt: '2026-12-04T08:00:00.000Z'));
      await t.tap(find.text('Open public status page'));
      await t.pumpAndSettle();
      expect(find.text(head), findsOneWidget, reason: status);
      expect(find.text(text), findsOneWidget, reason: status);
    }
    await t.pumpWidget(const SizedBox());
    await open(t, setup: (a) => a.passportStatusError = const HomeUnavailable());
    await t.tap(find.text('Open public status page'));
    await t.pumpAndSettle();
    expect(find.text('Try again'), findsOneWidget);
  });

  testWidgets('a refused download says so', (t) async {
    await open(t, setup: (a) => a.passportFile = null);
    await t.tap(find.text('Download PDF'));
    await t.pumpAndSettle();
    expect(find.text('Could not make the PDF. Try again.'), findsOneWidget);
  });

  testWidgets('with a section missing the button is off and the missing sections are listed', (t) async {
    await open(t, setup: (a) => a.passportData = copy(a.passportData, canDownload: false, missing: ['LinkedIn link', 'At least one session with a certificate']));
    await t.tap(find.text('Download PDF'));
    await t.pumpAndSettle();
    expect(api.passportFileAsked, 0);
    expect(find.text('Finish your profile to download your passport'), findsOneWidget);
    expect(find.text('· LinkedIn link'), findsOneWidget);
    expect(find.text('· At least one session with a certificate'), findsOneWidget);
  });

  testWidgets('an empty passport shows the empty lines', (t) async {
    await open(t, setup: (a) => a.passportData = PassportData(status: 'active', renewUrl: 'x', passportId: 'DOSCLUB-PASS-2222-3333', statusUrl: 'https://osf.example.test/v', name: 'New Member', canDownload: false, missing: ['Key skills']));
    expect(find.text('No sessions of 40 minutes or more yet.'), findsOneWidget);
    expect(find.text('No skills yet. Add them in Skills.'), findsOneWidget);
    expect(find.text('Your certificates appear here after each session you attend.'), findsOneWidget);
    expect(find.text('No hackathons added.'), findsOneWidget);
    expect(find.textContaining('Showing'), findsNothing);
  });

  testWidgets('an ended membership shows the paused card and Renew membership opens the Renew screen', (t) async {
    await open(t, setup: (a) => a.passportData = const PassportData(status: 'expired', renewUrl: 'https://one.example.test/renew'));
    for (final text in ['Not available'.toUpperCase(), 'Your Passport is paused', 'Your membership has ended. Renew to see it again. Your certificates stay downloadable.', 'Renew membership']) {
      expect(find.text(text), findsOneWidget, reason: text);
    }
    expect(find.text('Download PDF'), findsNothing);
    await t.tap(find.text('Renew membership'));
    await t.pumpAndSettle();
    expect(find.text('Renew your membership'), findsOneWidget);
  });

  testWidgets('PAY-2 the store app offers no renewal from an ended Passport', (t) async {
    await open(t, renewal: false, setup: (a) => a.passportData = const PassportData(status: 'expired', renewUrl: 'https://one.example.test/renew'));
    expect(find.text('Your Passport is paused'), findsOneWidget);
    expect(find.text('Renew membership'), findsNothing);
    expect(find.text('Your membership has ended. Your certificates stay downloadable.'), findsOneWidget);
  });

  testWidgets('offline card then Back to More', (t) async {
    await open(t, setup: (a) => a.passportError = const HomeUnavailable());
    expect(find.text('Try again'), findsOneWidget);
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    expect(find.text('Sign out'), findsOneWidget);
  });

  testWidgets('dark tokens', (t) async {
    await open(t, mode: ThemeMode.dark);
    expect(t.widget<Text>(find.text('Your verified record. Download it as a PDF to share.')).style!.color, OneColors.dark.muted);
  });
}
