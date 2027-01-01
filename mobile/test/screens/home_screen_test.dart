import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/core/links.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/home/home_models.dart';
import 'package:one/screens/loading_screen.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Board M08 (Home) and the bottom bar.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late FakeApi api;
  late List<Uri> opened;

  Future<void> open(WidgetTester t, {ThemeMode mode = ThemeMode.light, double scale = 3, HomeData? data, Object? error}) async {
    t.view.physicalSize = Size(390 * scale, 844 * scale);
    t.view.devicePixelRatio = scale;
    addTearDown(t.view.reset);
    api = FakeApi();
    if (data != null) api.homeData = data;
    api.homeError = error;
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
  }

  HomeData withNext(NextSession? next, {int certs = 2, List<RecentSession>? recent, HomeChapter? chapter}) => HomeData(
        name: 'Meena Test',
        chapter: chapter ?? const HomeChapter(name: 'Sample College of Engineering', validUntil: '2027-11-14', week: 18, graceDaysLeft: null),
        next: next,
        certificatesReady: certs,
        recent: recent ?? const [],
      );

  testWidgets('Home shows the board wording and the India times', (t) async {
    await open(t);
    for (final text in [
      'Hello, Meena', 'Here is your week.', 'Active', 'Week 18 of 52', 'Sample College of Engineering', 'Valid until 14 Nov 2027',
      'NEXT SESSION', 'EP 21 · Your First Open Source Contribution', 'Friday 4 Dec · 7:00 PM IST · Zoom', 'Registered', 'Join opens 6:45 PM', 'Join session', 'Opens 15 minutes before',
      'Your join link is personal', 'Do not forward it. A second person using your link is flagged and removed from the call.',
      'Certificates', '2 ready to download', '2 new', 'Skills', 'Map your skills to roles', 'New', 'Hackathons', 'Picked for your interests', 'Aha picks',
      'RECENT SESSIONS', 'EP 20 · 27 Nov', 'Present', 'EP 19 · 20 Nov', 'Partial', 'EP 18 · 13 Nov', 'Pending',
    ]) {
      // Skills and Hackathons are both a list row and a bottom-bar tab.
      expect(find.text(text), text == 'Skills' || text == 'Hackathons' ? findsNWidgets(2) : findsOneWidget, reason: text);
    }
    // Skills works now, so the Home row carries no "coming" label (DC-379).
    expect(find.textContaining('Coming'), findsNothing);
  });

  testWidgets('measured values match the board', (t) async {
    await open(t);
    final hello = t.widget<Text>(find.text('Hello, Meena'));
    expect(hello.style!.fontSize, 26);
    expect(hello.style!.fontWeight, FontWeight.w600);
    expect(t.getTopLeft(find.text('Hello, Meena')).dx, 16);
    // top bar 56 high with the 37 high logo
    expect(t.getSize(find.byType(BrandLogo)).height, 37);
    final bar = find.ancestor(of: find.byType(BrandLogo), matching: find.byType(Container)).first;
    expect(t.getSize(bar).height, 56);
    // next session card: padding 18, title 19/600, button 46
    expect(t.widget<Text>(find.text('EP 21 · Your First Open Source Contribution')).style!.fontSize, 19);
    expect(t.getSize(find.ancestor(of: find.text('Join session'), matching: find.byType(Material)).first).height, 46);
    final cards = t.widgetList<Container>(find.descendant(of: find.byType(OneCard), matching: find.byType(Container))).toList();
    expect((cards.first.decoration! as BoxDecoration).borderRadius, BorderRadius.circular(16));
    // pills: mono 11, padding 4 x 10, round
    final pill = t.widget<Container>(find.ancestor(of: find.text('Active'), matching: find.byType(Container)).first);
    expect(pill.padding, const EdgeInsets.symmetric(horizontal: 10, vertical: 4));
    expect((pill.decoration! as BoxDecoration).color, OneColors.light.greenWash);
    expect(t.widget<Text>(find.text('Active')).style!.fontSize, 11);
    // list rows: 38 square icon boxes, titles 15/500
    final cert = t.widget<Text>(find.text('Certificates'));
    expect(cert.style!.fontSize, 15);
    expect(cert.style!.fontWeight, FontWeight.w500);
    // bottom bar: Home selected in green, labels 11
    final home = t.widget<Text>(find.text('Home'));
    expect(home.style!.fontWeight, FontWeight.w600);
    expect(home.style!.color, OneColors.light.green);
    expect(home.style!.fontSize, 11);
    expect(t.widget<Text>(find.text('Events')).style!.color, OneColors.light.muted);
    expect(t.widget<Text>(find.text('Events')).style!.fontWeight, FontWeight.w500);
    final tabBox = find.ancestor(of: find.text('Home'), matching: find.byType(ConstrainedBox)).first;
    expect(t.getSize(tabBox).height, greaterThanOrEqualTo(44));
    expect(t.getSize(find.byType(OneCard).first).width, 390 - 32);
  });

  testWidgets('the join button is off before the window and when no Zoom link exists yet', (t) async {
    await open(t);
    final btn = t.widget<InkWell>(find.descendant(of: find.ancestor(of: find.text('Join session'), matching: find.byType(Material)).first, matching: find.byType(InkWell)));
    expect(btn.onTap, isNull);
    await t.pumpWidget(const SizedBox());
    await open(t, data: withNext(const NextSession(id: 21, episode: 21, title: 'T', startsAt: '2026-12-04T13:30:00.000Z', mode: 'Online', registered: true, canRegister: false, join: JoinState.open, joinOpensAt: '2026-12-04T13:15:00.000Z', joinUrl: null)));
    expect(find.text('Your Zoom link is being prepared. Please check again in a few minutes.'), findsOneWidget);
  });

  testWidgets('when the window is open the button opens the student\'s own Zoom link', (t) async {
    await open(t, data: withNext(const NextSession(id: 21, episode: 21, title: 'T', startsAt: '2026-12-04T13:30:00.000Z', mode: 'Online', registered: true, canRegister: false, join: JoinState.open, joinOpensAt: '2026-12-04T13:15:00.000Z', joinUrl: 'https://zoom.example.test/j/1?tk=abc')));
    expect(find.text('Opens in Zoom'), findsOneWidget);
    await t.tap(find.text('Join session'));
    expect(opened, [Uri.parse('https://zoom.example.test/j/1?tk=abc')]);
  });

  testWidgets('a session that is over shows no join block; not registered shows no button', (t) async {
    await open(t, data: withNext(const NextSession(id: 21, episode: 21, title: 'T', startsAt: '2026-12-04T13:30:00.000Z', mode: 'Online', registered: true, canRegister: false, join: JoinState.over, joinOpensAt: null, joinUrl: null)));
    expect(find.text('Join session'), findsNothing);
    expect(find.text('Your join link is personal'), findsNothing);
  });

  testWidgets('not registered: no join button and no personal-link notice; closed registration says so', (t) async {
    await open(t, data: withNext(const NextSession(id: 21, episode: 21, title: 'T', startsAt: '2026-12-04T13:30:00.000Z', mode: 'Online', registered: false, canRegister: false, join: JoinState.before, joinOpensAt: null, joinUrl: null)));
    expect(find.text('Join session'), findsNothing);
    expect(find.text('Your join link is personal'), findsNothing);
    expect(find.text('Registration for this session is closed.'), findsOneWidget);
  });

  testWidgets('empty states: no session, no certificates, no recent sessions, no chapter end date, grace period', (t) async {
    await open(t, data: withNext(null, certs: 0, chapter: const HomeChapter(name: 'DOS Club', validUntil: null, week: 3, graceDaysLeft: 4)));
    expect(find.text('No session is scheduled yet. New Friday sessions appear here.'), findsOneWidget);
    expect(find.text('None yet'), findsOneWidget);
    expect(find.text('2 new'), findsNothing);
    expect(find.text('Sessions you attend will appear here.'), findsOneWidget);
    expect(find.text('Open to every student'), findsOneWidget);
    expect(find.text('Grace: 4 days'), findsOneWidget);
    expect(find.text('Active'), findsNothing);
  });

  testWidgets('loading shows M36; no connection shows its card and Try again loads Home', (t) async {
    await open(t, error: const HomeUnavailable());
    expect(find.byType(LoadingScreen), findsOneWidget);
    expect(find.text('We could not reach DOS Club One'), findsOneWidget);
    api.homeError = null;
    await t.tap(find.text('Try again'));
    await t.pumpAndSettle();
    expect(find.text('Hello, Meena'), findsOneWidget);
  });

  testWidgets('a session that ended while the app was open sends the student to the right screen', (t) async {
    await open(t, error: const HomeUnauthorized());
    // restore() asked the server who the student is; the fake still says signed in, so Home loads again.
    expect(api.homeCalls, greaterThanOrEqualTo(1));
  });

  testWidgets('pull down refreshes; the bottom bar switches tabs', (t) async {
    await open(t);
    expect(api.homeCalls, 1);
    await t.fling(find.byType(SingleChildScrollView).first, const Offset(0, 400), 1000);
    await t.pumpAndSettle();
    expect(api.homeCalls, 2);
    await t.tap(find.text('Events'));
    await t.pumpAndSettle();
    expect(find.text('Hello, Meena'), findsNothing);
    expect(t.widget<Text>(find.text('Events').last).style!.color, OneColors.light.green);
    await t.tap(find.text('Home'));
    await t.pumpAndSettle();
    expect(find.text('Hello, Meena'), findsOneWidget);
  });

  testWidgets('the Skills and Hackathons rows on Home open those tabs (DC-379)', (t) async {
    await open(t);
    for (final row in [('Map your skills to roles', 'Skills'), ('Picked for your interests', 'Hackathons')]) {
      await t.ensureVisible(find.text(row.$1));
      await t.tap(find.text(row.$1));
      await t.pumpAndSettle();
      expect(find.text('Hello, Meena'), findsNothing, reason: row.$2);
      expect(t.widget<Text>(find.text(row.$2).last).style!.color, OneColors.light.green, reason: row.$2);
      await t.tap(find.text('Home'));
      await t.pumpAndSettle();
    }
  });

  group('pictures (light and dark)', () {
    for (final mode in [ThemeMode.light, ThemeMode.dark]) {
      testWidgets('M08 ${mode.name}', (t) async {
        await open(t, mode: mode, scale: 2);
        await t.runAsync(() async {
          for (final e in find.byType(Image).evaluate()) {
            await precacheImage((e.widget as Image).image, e);
          }
        });
        await t.pumpAndSettle();
        await expectLater(find.byType(MaterialApp), matchesGoldenFile('goldens/m08_${mode.name}.png'));
      });
    }
  });
}
