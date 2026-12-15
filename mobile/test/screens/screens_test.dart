import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/auth_models.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/screens/blocked_screen.dart';
import 'package:one/screens/sign_in_screen.dart';
import 'package:one/screens/takeover_screen.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

Widget app(FakeApi api, MemoryStore store, FakeBrowser browser, {ThemeMode mode = ThemeMode.light}) => ProviderScope(
      overrides: [...lockOverrides(), apiProvider.overrideWithValue(api), sessionStoreProvider.overrideWithValue(store), browserProvider.overrideWithValue(browser)],
      child: OneApp(themeMode: mode),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  late FakeApi api;
  late MemoryStore store;
  setUp(() {
    api = FakeApi();
    store = MemoryStore();
  });

  // A phone-sized window like the canvas boards (390 wide).
  void phone(WidgetTester t) {
    t.view.physicalSize = const Size(390 * 3, 844 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
  }

  testWidgets('no saved sign-in shows the welcome screen from board Main', (t) async {
    phone(t);
    await t.pumpWidget(app(api, store, FakeBrowser(() => {})));
    await t.pumpAndSettle();
    expect(find.text('Welcome back'), findsOneWidget);
    expect(find.text('Google'), findsOneWidget);
    expect(find.text('Microsoft'), findsOneWidget);
    expect(find.text('GitHub'), findsOneWidget);
    expect(find.text('DOS Club One is invite-only'), findsOneWidget);
    expect(find.textContaining('Need access?', findRichText: true), findsOneWidget);
  });

  testWidgets('SIGN-1 first screen (DC-349): provider buttons 48 high, pill, in one line; logo and text at page padding 16', (t) async {
    phone(t);
    await t.pumpWidget(app(api, store, FakeBrowser(() => {})));
    await t.pumpAndSettle();
    final boxes = [for (final n in ['Google', 'Microsoft', 'GitHub']) find.ancestor(of: find.text(n), matching: find.byType(Material)).first];
    for (final g in boxes) {
      expect(t.getSize(g).height, 48);
      expect(t.getSize(g).width, lessThan(120)); // reduced width, so all three fit in one row
      expect((t.widget<Material>(g).shape as StadiumBorder).side.color, OneColors.light.border);
    }
    expect({for (final g in boxes) t.getTopLeft(g).dy}.length, 1); // same line
    expect(t.getTopLeft(find.byType(BrandLogo)).dx, 16);
    final headline = t.widget<Text>(find.byWidgetPredicate((w) => w is Text && w.textSpan?.toPlainText().startsWith('Your Friday night') == true));
    expect([headline.style!.fontSize, headline.style!.fontWeight], [30, FontWeight.w600]);
    expect(find.text('Tap to sign in'), findsOneWidget);
    // The long paragraph and the numbers are gone.
    expect(find.textContaining('Learn from people'), findsNothing);
    expect(find.text('registrations'), findsNothing);
  });

  testWidgets('SIGN-2 first screen shows what is inside: Certificates, Skills, Hackathons', (t) async {
    phone(t);
    await t.pumpWidget(app(api, store, FakeBrowser(() => {})));
    await t.pumpAndSettle();
    for (final n in ['Certificates', 'Skills', 'Hackathons']) {
      expect(find.text(n), findsOneWidget, reason: n);
    }
    expect(find.text('Every session you attend, verifiable.'), findsOneWidget);
  });

  testWidgets('SIGN-3 no scrolling and no overflow on tall, normal and short phones', (t) async {
    for (final h in [932.0, 844.0, 740.0, 667.0, 568.0]) {
      t.view.physicalSize = Size(390 * 2, h * 2);
      t.view.devicePixelRatio = 2;
      await t.pumpWidget(app(api..speakers = const [SignInSpeaker(id: 1, name: 'Ms P Pavana Lakshmi'), SignInSpeaker(id: 2, name: 'Mr Bharathi')], store, FakeBrowser(() => {})));
      await t.pumpAndSettle();
      expect(find.byType(SingleChildScrollView), findsNothing, reason: 'height $h');
      expect(find.byType(Scrollable), findsNothing, reason: 'height $h');
      expect(t.takeException(), isNull, reason: 'height $h');
      expect(t.getBottomLeft(find.textContaining('Need access?', findRichText: true)).dy, lessThanOrEqualTo(h), reason: 'height $h');
    }
    addTearDown(t.view.reset);
  });

  testWidgets('SIGN-4 speakers from the server show as round pictures (initials when there is no picture); none means no row', (t) async {
    phone(t);
    api.speakers = const [SignInSpeaker(id: 1, name: 'Ms P Pavana Lakshmi'), SignInSpeaker(id: 2, name: 'Mr Bharathi Thangappalam')];
    await t.pumpWidget(app(api, store, FakeBrowser(() => {})));
    await t.pumpAndSettle();
    expect(find.text('Speakers from industry'), findsOneWidget);
    expect(find.text('PL'), findsOneWidget);
    expect(find.text('BT'), findsOneWidget);
    api.speakers = const [];
    await t.pumpWidget(const SizedBox());
    await t.pumpWidget(app(api, store, FakeBrowser(() => {})));
    await t.pumpAndSettle();
    expect(find.text('Speakers from industry'), findsNothing);
  });

  testWidgets('tapping Google starts the browser sign-in and lands on Home', (t) async {
    phone(t);
    await t.pumpWidget(app(api, store, FakeBrowser(() => {'status': 'ok', 'code': 'good'})));
    await t.pumpAndSettle();
    await t.tap(find.text('Google'));
    await t.pumpAndSettle();
    expect(api.lastProvider, 'google');
    expect(find.text('Hello, Meena'), findsOneWidget);
  });

  testWidgets('a failed return shows a notice on the sign-in screen', (t) async {
    phone(t);
    await t.pumpWidget(app(api, store, FakeBrowser(() => {'status': 'error'})));
    await t.pumpAndSettle();
    await t.tap(find.text('GitHub'));
    await t.pumpAndSettle();
    expect(find.text('We could not sign you in'), findsOneWidget);
  });

  testWidgets('a saved sign-in goes straight to Home', (t) async {
    phone(t);
    store.token = 'tok-1';
    await t.pumpWidget(app(api, store, FakeBrowser(() => {})));
    await t.pumpAndSettle();
    expect(find.text('Hello, Meena'), findsOneWidget);
    expect(find.text('Here is your week.'), findsOneWidget);
  });

  testWidgets('no connection shows the card from board M36 and Try again asks again', (t) async {
    phone(t);
    store.token = 'tok-1';
    api.meResult = const MeResult.failed(MeFailure.offline);
    await t.pumpWidget(app(api, store, FakeBrowser(() => {})));
    await t.pumpAndSettle();
    expect(find.text('We could not reach DOS Club One'), findsOneWidget);
    api.meResult = const MeResult.ok(Me(id: 'm1', name: 'Meena Test', email: 'meena@college.example.test'));
    await t.tap(find.text('Try again'));
    await t.pumpAndSettle();
    expect(find.text('Hello, Meena'), findsOneWidget);
  });

  testWidgets('signed in on another device: M05 names the device, Continue here signs in', (t) async {
    phone(t);
    await t.pumpWidget(app(api, store, FakeBrowser(() => {'status': 'other_device', 'code': 'good', 'device': 'Chrome on Windows', 'last': DateTime.now().subtract(const Duration(minutes: 3)).toUtc().toIso8601String()})));
    await t.pumpAndSettle();
    await t.tap(find.text('Google'));
    await t.pumpAndSettle();
    expect(find.text('You are signed in on another device'), findsOneWidget);
    expect(find.text('Chrome on Windows'), findsOneWidget);
    expect(find.text('last active 3 minutes ago'), findsOneWidget);
    expect(find.byType(TakeoverScreen), findsOneWidget);
    await t.tap(find.text('Continue here'));
    await t.pumpAndSettle();
    expect(find.text('Hello, Meena'), findsOneWidget);
  });

  testWidgets('Cancel on M05 returns to sign-in', (t) async {
    phone(t);
    await t.pumpWidget(app(api, store, FakeBrowser(() => {'status': 'other_device', 'code': 'good'})));
    await t.pumpAndSettle();
    await t.tap(find.text('Google'));
    await t.pumpAndSettle();
    await t.tap(find.text('Cancel'));
    await t.pumpAndSettle();
    expect(find.byType(SignInScreen), findsOneWidget);
  });

  group('blocked cards (board M04) use the board wording', () {
    Future<void> reach(WidgetTester t, Map<String, String> reply) async {
      phone(t);
      await t.pumpWidget(app(api, store, FakeBrowser(() => reply)));
      await t.pumpAndSettle();
      await t.tap(find.text('Google'));
      await t.pumpAndSettle();
      expect(find.byType(BlockedScreen), findsOneWidget);
    }

    testWidgets('not enrolled', (t) async {
      await reach(t, {'status': 'not_enrolled'});
      expect(find.text('Your email is not on a roster'), findsOneWidget);
      expect(find.text('Join on OSF'), findsOneWidget);
      expect(find.text('Contact support'), findsOneWidget);
    });
    testWidgets('chapter not started shows the chapter and the India date', (t) async {
      await reach(t, {'status': 'chapter_not_started', 'chapter': 'Sample College', 'at': '2027-01-01'});
      expect(find.text('Sample College chapter starts on 1 Jan 2027'), findsOneWidget);
      expect(find.text('Remind me by email'), findsOneWidget);
    });
    testWidgets('deactivated shows the date', (t) async {
      await reach(t, {'status': 'deactivated', 'at': '2026-11-12'});
      expect(find.text('Your access was removed on 12 Nov 2026'), findsOneWidget);
      expect(find.text('Contact college admin'), findsOneWidget);
    });
    testWidgets('chapter expired', (t) async {
      await reach(t, {'status': 'chapter_expired', 'chapter': 'Sample College'});
      expect(find.text('Your college chapter has ended'), findsOneWidget);
      expect(find.text('View my passport'), findsOneWidget);
    });
    testWidgets('Back to sign in returns to the welcome screen', (t) async {
      await reach(t, {'status': 'not_enrolled'});
      await t.ensureVisible(find.text('Back to sign in'));
      await t.tap(find.text('Back to sign in'));
      await t.pumpAndSettle();
      expect(find.byType(SignInScreen), findsOneWidget);
    });
  });

  testWidgets('signed in elsewhere: the saved token is dropped and the card shows the India time', (t) async {
    phone(t);
    store.token = 'old';
    api.meResult = const MeResult.failed(MeFailure.replaced, at: '2026-12-13T14:12:00.000Z');
    await t.pumpWidget(app(api, store, FakeBrowser(() => {})));
    await t.pumpAndSettle();
    expect(find.text('You were signed out'), findsOneWidget);
    expect(find.text('Your account was opened on another device at 7:42 PM. Sign in again to continue here.'), findsOneWidget);
    expect(store.token, isNull);
    await t.tap(find.text('Sign in again'));
    await t.pumpAndSettle();
    expect(find.byType(SignInScreen), findsOneWidget);
  });

  group('dark theme (DC-263)', () {
    testWidgets('uses the dark background and the dark logo', (t) async {
      phone(t);
      await t.pumpWidget(app(api, store, FakeBrowser(() => {}), mode: ThemeMode.dark));
      await t.pumpAndSettle();
      expect(t.widget<Scaffold>(find.byType(Scaffold)).backgroundColor ?? Theme.of(t.element(find.byType(Scaffold))).scaffoldBackgroundColor, OneColors.dark.bg);
      final img = t.widget<Image>(find.byType(Image).first);
      expect((img.image as AssetImage).assetName, 'assets/brand/dos-club-one-dark.png');
    });
    testWidgets('light theme uses the light logo', (t) async {
      phone(t);
      await t.pumpWidget(app(api, store, FakeBrowser(() => {})));
      await t.pumpAndSettle();
      final img = t.widget<Image>(find.byType(Image).first);
      expect((img.image as AssetImage).assetName, 'assets/brand/dos-club-one-light.png');
    });
  });

  test('the bundled assets named in the code exist in the build', () async {
    for (final a in ['dos-club-one-light', 'dos-club-one-dark', 'dos-club-mark', 'google', 'microsoft', 'github', 'github_dark']) {
      final data = await rootBundle.load('assets/brand/$a.png');
      expect(data.lengthInBytes, greaterThan(100), reason: a);
    }
  });
}
