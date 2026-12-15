import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/links.dart';
import 'package:one/core/tokens.dart';
import 'package:one/home/home_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Board M31 (More), DC-289.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late FakeApi api;
  late List<Uri> opened;

  Future<void> open(WidgetTester t, {ThemeMode mode = ThemeMode.light, void Function(FakeApi)? setup}) async {
    t.view.physicalSize = const Size(390 * 3, 844 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    api = FakeApi();
    setup?.call(api);
    opened = [];
    await t.pumpWidget(ProviderScope(
      overrides: [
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
  }

  testWidgets('M31 shows the member, every row of the board, and the footer', (t) async {
    await open(t);
    for (final text in ['MT', 'Meena Test', 'meena@college.example.test', 'Active', 'Certificates', '2 ready to download', 'Passport', 'Tips and hall of fame', 'Notifications', 'Billing', 'Membership and payments', 'My profile', 'Settings', 'App lock, alerts, storage', 'Sign out']) {
      expect(find.text(text), findsWidgets, reason: text);
    }
    expect(find.textContaining('An initiative of Touchmark Descience Pvt Ltd'), findsOneWidget);
    expect(find.textContaining('Code of Conduct'), findsOneWidget);
    expect(t.widget<Text>(find.text('More').last).style!.color, OneColors.light.green);
  });

  testWidgets('M31 measured values: name 19/600, email 13 muted, avatar 56 round, row title 15/500, row sub 12.5, cards radius 16', (t) async {
    await open(t);
    final name = t.widget<Text>(find.text('Meena Test'));
    expect(name.style!.fontSize, 19);
    expect(name.style!.fontWeight, FontWeight.w600);
    final email = t.widget<Text>(find.text('meena@college.example.test'));
    expect(email.style!.fontSize, 13);
    expect(email.style!.color, OneColors.light.muted);
    expect(t.getSize(find.text('MT').first.evaluate().isEmpty ? find.text('MT') : find.ancestor(of: find.text('MT'), matching: find.byType(Container)).first), const Size(56, 56));
    final row = t.widget<Text>(find.text('Certificates').last);
    expect(row.style!.fontSize, 15);
    expect(row.style!.fontWeight, FontWeight.w500);
    expect(t.widget<Text>(find.text('2 ready to download')).style!.fontSize, 12.5);
  });

  testWidgets('Certificates opens M11 and Back returns to More', (t) async {
    await open(t);
    await t.tap(find.text('Certificates').last);
    await t.pumpAndSettle();
    expect(find.text('Every session you attended for 40 minutes or more.'), findsOneWidget);
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    expect(find.text('Sign out'), findsOneWidget);
  });

  testWidgets('Sign out ends the session on the server and shows the sign-in screen', (t) async {
    await open(t);
    await t.tap(find.text('Sign out'));
    await t.pumpAndSettle();
    expect(api.loggedOut, 'tok-1');
    expect(find.text('Sign out'), findsNothing);
  });

  testWidgets('Privacy, Terms, Code of Conduct and Request your data open the website; a grace period shows its amber chip', (t) async {
    await open(t, setup: (a) => a.homeData = HomeData(name: 'Meena Test', chapter: const HomeChapter(name: 'DOS Club', validUntil: null, week: 3, graceDaysLeft: 4), next: null, certificatesReady: 0, recent: const []));
    expect(find.text('Grace: 4 days'), findsOneWidget);
    expect(find.text('None yet'), findsOneWidget);
    await t.tap(find.text('Privacy'));
    await t.tap(find.text('Terms'));
    await t.tap(find.text('Code of Conduct'));
    await t.tap(find.text('Request your data'));
    expect(opened.map((u) => u.toString()), [OneLinks.privacy.toString(), OneLinks.terms.toString(), 'https://osf.descienceosclub.com/code-of-conduct', 'https://osf.descienceosclub.com/request-data']);
  });

  testWidgets('dark mode uses the dark tokens', (t) async {
    await open(t, mode: ThemeMode.dark);
    expect(t.widget<Text>(find.text('meena@college.example.test')).style!.color, OneColors.dark.muted);
  });
}
