import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late List<Uri> opened;
  Widget build(Map<String, String> reply) => ProviderScope(
        overrides: [
        ...lockOverrides(),
          apiProvider.overrideWithValue(FakeApi()),
          sessionStoreProvider.overrideWithValue(MemoryStore()),
          browserProvider.overrideWithValue(FakeBrowser(() => reply)),
          linkOpenerProvider.overrideWithValue((u) async {
            opened.add(u);
            return true;
          }),
        ],
        child: const OneApp(themeMode: ThemeMode.light),
      );
  setUp(() => opened = []);
  void phone(WidgetTester t) {
    t.view.physicalSize = const Size(390 * 3, 844 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
  }

  testWidgets('welcome screen links open the privacy page and the contact address, with no way to join', (t) async {
    phone(t);
    await t.pumpWidget(build({}));
    await t.pumpAndSettle();
    expect(find.textContaining('Need access?', findRichText: true), findsNothing);
    await t.tap(find.text('Privacy'));
    await t.tap(find.text('Terms'));
    await t.tap(find.text('Help'));
    expect(opened, [OneLinks.privacy, OneLinks.terms, OneLinks.contact]);
    expect(OneLinks.terms.toString(), 'https://osf.descienceosclub.com/terms-of-service');
    expect(OneLinks.privacy.toString(), 'https://one.descienceosclub.com/privacy');
    expect(OneLinks.contact.toString(), 'mailto:info@descienceosclub.com');
  });

  testWidgets('PAY-3 the blocked card offers no way to join; contact support still opens', (t) async {
    phone(t);
    await t.pumpWidget(build({'status': 'not_enrolled'}));
    await t.pumpAndSettle();
    await t.tap(find.text('Google'));
    await t.pumpAndSettle();
    expect(find.text('Join on OSF'), findsNothing);
    expect(find.textContaining('Join through Open Source Friday ↗'), findsNothing);
    await t.tap(find.text('Contact support'));
    expect(opened, [OneLinks.contact]);
  });

  testWidgets('EXP-2 an expired member gets the plain expired card, with nothing to join, renew or pay', (t) async {
    phone(t);
    await t.pumpWidget(build({'status': 'chapter_expired', 'chapter': 'Sample College'}));
    await t.pumpAndSettle();
    await t.tap(find.text('Google'));
    await t.pumpAndSettle();
    expect(find.text('Your membership has expired'), findsOneWidget);
    expect(find.text('Please check with your admin.'), findsOneWidget);
    expect(find.text('Back to sign in'), findsOneWidget);
    for (final word in ['Renew', 'Pay', 'membership.', 'join', 'View my passport']) {
      expect(find.textContaining(word), findsNothing, reason: word);
    }
  });

  testWidgets('Remind me by email sends the one-purpose code and the verifier, then the button is used up', (t) async {
    phone(t);
    final api = FakeApi();
    await t.pumpWidget(ProviderScope(
      overrides: [
        ...lockOverrides(),
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(MemoryStore()),
        browserProvider.overrideWithValue(FakeBrowser(() => {'status': 'chapter_not_started', 'code': 'rem-code', 'chapter': 'Future College', 'at': '2099-01-01'})),
      ],
      child: const OneApp(themeMode: ThemeMode.light),
    ));
    await t.pumpAndSettle();
    await t.tap(find.text('Google'));
    await t.pumpAndSettle();
    await t.tap(find.text('Remind me by email'));
    await t.pumpAndSettle();
    expect(api.reminded!['code'], 'rem-code');
    expect(api.reminded!['verifier'], isNotNull);
    expect(api.reminded!['token'], isNull);
    expect(find.text('Reminder saved'), findsOneWidget);
    api.reminded = null;
    await t.tap(find.text('Reminder saved'));
    await t.pumpAndSettle();
    expect(api.reminded, isNull); // already saved: not sent twice
  });
}
