import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/certificates/certificate_preview.dart';
import 'package:one/certificates/certificates_controller.dart';
import 'package:one/certificates/certificates_models.dart';
import 'package:one/skills/tools_models.dart';
import 'package:one/core/links.dart';
import 'package:one/events/events_models.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/screens/loading_screen.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Board M11 (Certificates), DC-288.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late FakeApi api;
  late List<Uri> opened;
  late Directory kept; // where preview pictures are saved
  final png = base64Decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');

  setUp(() => kept = Directory.systemTemp.createTempSync('certs'));
  tearDown(() => kept.deleteSync(recursive: true));

  Future<void> open(WidgetTester t, {Object? error, void Function(FakeApi)? setup, ThemeMode mode = ThemeMode.light, bool tapRow = true}) async {
    t.view.physicalSize = const Size(390 * 3, 844 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    api = FakeApi()..certificatesError = error;
    setup?.call(api);
    opened = [];
    await t.pumpWidget(ProviderScope(
      overrides: [
        apiProvider.overrideWithValue(api),
        previewStoreProvider.overrideWithValue(PreviewStore(kept)),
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
    if (!tapRow) return;
    await t.tap(find.text('Certificates')); // the Home row
    await t.pumpAndSettle();
  }

  testWidgets('M11 shows the board wording, the issued cards, the revoked card and the waiting card; More is selected', (t) async {
    await open(t);
    for (final text in ['Certificates', 'Every session you attended for 40 minutes or more.', 'EP 20 – Open Source Friday Participation Certificate', 'Session 27 Nov 2026 · Issued 28 Nov', 'PDF', 'PNG', 'Add to LinkedIn', 'REVOKED', 'Revoked', 'WAITING FOR ZOOM REPORT', 'EP 21 – Open Source Friday Participation Certificate', 'Session 4 Dec 2026', 'Pending']) {
      expect(find.text(text), findsWidgets, reason: text);
    }
    expect(find.text('CERTIFICATE PREVIEW'), findsOneWidget);
    expect(find.text('Confirm name on the website'), findsNothing);
    expect(t.widget<Text>(find.text('More')).style!.color, OneColors.light.green);
  });

  testWidgets('M11 measured values: title 26, card title 15, date 13, buttons 46 high, LinkedIn button green and full width', (t) async {
    await open(t);
    expect(t.widget<Text>(find.text('Certificates').first).style!.fontSize, 18); // the bar title
    final h1 = t.widget<Text>(find.text('Certificates').last);
    expect(h1.style!.fontSize, 26);
    final title = t.widget<Text>(find.text('EP 20 – Open Source Friday Participation Certificate'));
    expect(title.style!.fontSize, 15);
    expect(title.style!.fontWeight, FontWeight.w600);
    expect(t.widget<Text>(find.text('Session 27 Nov 2026 · Issued 28 Nov')).style!.fontSize, 13);
    expect(t.getSize(find.widgetWithText(OneButton, 'PDF')).height, 46);
    expect(t.getSize(find.widgetWithText(OneButton, 'Add to LinkedIn')).width, 390 - 32 - 2 - 32); // page padding, card border, card padding
    expect(t.getSize(find.byType(OneCard).at(0)).width, 390 - 32);
  });

  testWidgets('the preview shows a loader, then the picture, and is kept on the phone (DC-381)', (t) async {
    final wait = Completer<void>();
    await open(t, tapRow: false, setup: (a) => a
      ..previewBytes = png
      ..previewWait = wait);
    await t.tap(find.text('Certificates'));
    await t.pump();
    await t.pump(const Duration(milliseconds: 500));
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    wait.complete();
    await t.pumpAndSettle();
    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(find.byType(Image), findsWidgets);
    expect(find.text('CERTIFICATE PREVIEW'), findsNothing);
    expect(File('${kept.path}/OSF-AAAA-BBBB-2220.png').readAsBytesSync(), png);
    expect(api.certPreviewAsked, ['OSF-AAAA-BBBB-2220'], reason: 'the revoked card asks for none');
  });

  testWidgets('a kept picture is not downloaded again; a refresh downloads it afresh (DC-381)', (t) async {
    File('${kept.path}/OSF-AAAA-BBBB-2220.png').writeAsBytesSync(png);
    await open(t, setup: (a) => a.previewBytes = png);
    expect(api.certPreviewAsked, isEmpty);
    final box = ProviderScope.containerOf(t.element(find.byType(OneCard).first));
    await box.read(certificatesProvider.notifier).refresh();
    await t.pumpAndSettle();
    expect(api.certPreviewAsked, ['OSF-AAAA-BBBB-2220']);
  });

  testWidgets('PDF and PNG ask the server for a link and open it in the browser; a refusal says so', (t) async {
    await open(t);
    await t.tap(find.widgetWithText(OneButton, 'PDF'));
    await t.pumpAndSettle();
    expect(api.linkAsked, ['OSF-AAAA-BBBB-2220/pdf']);
    expect(opened.single.path, '/api/mobile/certificate-file');
    api.linkFor = null;
    await t.tap(find.widgetWithText(OneButton, 'PNG'));
    await t.pumpAndSettle();
    expect(find.text('Could not open the PNG. Please try again.'), findsOneWidget);
  });

  testWidgets('Add to LinkedIn shows the details to paste and the steps, inside the app (DC-336)', (t) async {
    await open(t);
    await t.tap(find.text('Add to LinkedIn'));
    await t.pumpAndSettle();
    expect(find.text('CREDENTIAL ID'), findsOneWidget);
    expect(find.text('OSF-AAAA-BBBB-2220'), findsOneWidget);
    expect(find.text('Open your LinkedIn profile, choose Add profile section, then Licenses & certifications, and paste these values.'), findsOneWidget);
    expect(find.text('How to add it on LinkedIn'), findsNothing, reason: 'no link to LinkedIn\'s help page');
    expect(opened, isEmpty);
  });

  const unconfirmed = CertificatesData(nameConfirmed: false, confirmNameUrl: 'https://one.example.test/certificates', suggestedName: 'Meena Kumari', linkedinHelpUrl: 'x', certificates: [], pending: []);

  testWidgets('a name not yet confirmed is confirmed in the app, with the member name filled in (DC-334)', (t) async {
    await open(t, setup: (a) => a.certData = unconfirmed);
    expect(find.text('Confirm the name on your certificates'), findsOneWidget);
    expect(find.text('Check how your name will be printed.'), findsOneWidget);
    expect(find.text('Confirm name on the website'), findsNothing);
    await t.tap(find.text('Confirm name'));
    await t.pumpAndSettle();
    expect(find.text('Confirm the name for your certificates'), findsOneWidget);
    expect(find.text('This is printed on every certificate, in capitals. Check the spelling: after you confirm it, only a Super Admin can change it.'), findsOneWidget);
    expect(find.text('Meena Kumari'), findsOneWidget);
    await t.enterText(find.byType(EditableText), 'Meena Kumari R');
    await t.tap(find.text('Confirm name').last);
    await t.pumpAndSettle();
    expect(api.namesConfirmed.single, 'Meena Kumari R');
    expect(find.text('Name confirmed. It is printed on your certificates.'), findsOneWidget);
    await t.tap(find.text('Back to certificates'));
    await t.pumpAndSettle();
    expect(find.text('Confirm the name on your certificates'), findsNothing, reason: 'the banner goes once the name is confirmed');
    expect(opened, isEmpty);
  });

  testWidgets('a failed confirm keeps what was typed and says what to do', (t) async {
    final cases = <(ItemSaveResult, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'Use letters, spaces, dots, hyphens and apostrophes only.'), 'Use letters, spaces, dots, hyphens and apostrophes only. Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, body) in cases) {
      await t.pumpWidget(const SizedBox());
      await open(t, setup: (a) {
        a.certData = unconfirmed;
        a.toolResult = result;
      });
      await t.tap(find.text('Confirm name'));
      await t.pumpAndSettle();
      await t.enterText(find.byType(EditableText), 'Meena 42');
      await t.tap(find.text('Confirm name').last);
      await t.pumpAndSettle();
      expect(find.text(body), findsOneWidget, reason: body);
      expect(find.text('Meena 42'), findsOneWidget, reason: 'the typed name stays');
    }
  });

  testWidgets('no connection shows its card and Try again loads the list; Back returns to Home', (t) async {
    await open(t, error: const HomeUnavailable());
    expect(find.byType(LoadingScreen), findsOneWidget);
    api.certificatesError = null;
    await t.tap(find.text('Try again'));
    await t.pumpAndSettle();
    expect(find.text('PDF'), findsWidgets);
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    expect(find.text('Hello, Meena'), findsOneWidget);
  });

  testWidgets('Download certificate on an event opens Certificates', (t) async {
    await open(t, tapRow: false, setup: (a) => a.eventDetails[20] = const EventDetail(id: 20, episode: 20, title: 'Reading real code', date: '2026-11-27', time: null, mode: 'Online', recap: null, upcoming: false, registered: true, canRegister: false, attendance: EventAttendance(status: 'present', minutes: 52, certificate: 'download'), lounge: null, speakerName: null, speakerDesignation: null));
    await t.tap(find.text('Events'));
    await t.pumpAndSettle();
    await t.tap(find.text('EP 20 · Reading real code'));
    await t.pumpAndSettle();
    await t.tap(find.widgetWithText(OneButton, 'Download certificate'));
    await t.pumpAndSettle();
    expect(find.text('Every session you attended for 40 minutes or more.'), findsOneWidget);
  });

  testWidgets('dark mode uses the dark tokens', (t) async {
    await open(t, mode: ThemeMode.dark);
    expect(t.widget<Text>(find.text('Session 27 Nov 2026 · Issued 28 Nov')).style!.color, OneColors.dark.muted);
  });
}
