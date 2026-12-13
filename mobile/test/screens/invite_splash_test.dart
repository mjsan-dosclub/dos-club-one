import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/auth_models.dart';
import 'package:one/auth/invite_controller.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/screens/home_screen.dart';
import 'package:one/screens/invite_screen.dart';
import 'package:one/screens/loading_screen.dart';
import 'package:one/screens/sign_in_screen.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Boards M02 (seat invite) and M35 (splash).
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late FakeApi api;
  late MemoryStore session;

  Future<void> open(WidgetTester t, {Map<String, String> reply = const {}, ThemeMode mode = ThemeMode.light, double scale = 3, Duration splash = Duration.zero}) async {
    t.view.physicalSize = Size(390 * scale, 844 * scale);
    t.view.devicePixelRatio = scale;
    addTearDown(t.view.reset);
    api = FakeApi();
    session = MemoryStore();
    await t.pumpWidget(ProviderScope(
      overrides: [
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(session),
        browserProvider.overrideWithValue(FakeBrowser(() => reply)),
        ...lockOverrides(splash: splash),
      ],
      child: OneApp(themeMode: mode),
    ));
    await t.pumpAndSettle();
  }

  Future<void> link(WidgetTester t, String url) async {
    await t.binding.handlePushRoute(url);
    await t.pumpAndSettle();
  }

  group('invitation link parsing', () {
    test('only https://<server host>/invite/<token> gives a token', () {
      String? f(String u) => inviteTokenFrom(Uri.parse(u), host: 'one.example.test');
      expect(f('https://one.example.test/invite/abc123'), 'abc123');
      expect(f('http://one.example.test/invite/abc123'), isNull);
      expect(f('https://evil.example.test/invite/abc123'), isNull);
      expect(f('https://one.example.test/invite/'), isNull);
      expect(f('https://one.example.test/invite/a/b'), isNull);
      expect(f('https://one.example.test/sign-in?invite=abc'), isNull);
      expect(f('https://one.example.test/invite/${'x' * 201}'), isNull);
      expect(f('com.descienceosclub.one://invite/abc123'), isNull);
    });
  });

  group('M02 seat invite', () {
    testWidgets('a good link opens M02 with the college and the masked email, in the board wording and sizes', (t) async {
      await open(t);
      expect(find.byType(SignInScreen), findsOneWidget);
      await link(t, 'https://one.example.test/invite/good-invite');
      expect(api.previewAsked, 'good-invite');
      expect(find.byType(InviteScreen), findsOneWidget);
      for (final text in ['Seat invite', 'SEAT INVITE', 'Sample College of Engineering', 'has reserved a seat for you', 'This link works once and only for the email your college registered. Sign in with that account to claim your seat.', 'INVITED EMAIL', 'm*****r@gmail.com', 'Continue with Google', 'Continue with Microsoft', 'Continue with GitHub', '© 2026 Descience Open Source Club']) {
        expect(find.text(text), findsOneWidget, reason: text);
      }
      expect(find.textContaining('meena'), findsNothing); // never the full address
      final title = t.widget<Text>(find.text('Sample College of Engineering'));
      expect(title.style!.fontSize, 26);
      expect(title.style!.fontWeight, FontWeight.w600);
      expect(title.style!.height, 1.15);
      expect(t.widget<Text>(find.text('has reserved a seat for you')).style!.fontSize, 18);
      expect(t.widget<Text>(find.text('m*****r@gmail.com')).style!.fontSize, 16);
      expect(t.getSize(find.ancestor(of: find.text('Seat invite').first, matching: find.byType(Container)).first).height, 56);
      for (final p in ['Google', 'Microsoft', 'GitHub']) {
        expect(t.getSize(find.ancestor(of: find.text('Continue with $p'), matching: find.byType(Material)).first).height, 48, reason: p);
      }
      final google = t.widget<Material>(find.ancestor(of: find.text('Continue with Google'), matching: find.byType(Material)).first);
      expect((google.shape! as StadiumBorder).side.color, OneColors.light.green); // the board's green border
      final microsoft = t.widget<Material>(find.ancestor(of: find.text('Continue with Microsoft'), matching: find.byType(Material)).first);
      expect((microsoft.shape! as StadiumBorder).side.color, OneColors.light.border);
      final card = t.widget<Container>(find.descendant(of: find.byType(OneCard), matching: find.byType(Container)).first);
      expect(card.padding, const EdgeInsets.all(18));
      expect((card.decoration! as BoxDecoration).borderRadius, BorderRadius.circular(16));
      expect(t.getTopLeft(find.text('SEAT INVITE')).dx, 16);
    });

    testWidgets('a college-less invite says "Your college" as the web does', (t) async {
      await open(t);
      api.preview = const InvitePreview(college: null, maskedEmail: 'm*****r@gmail.com');
      await link(t, 'https://one.example.test/invite/good-invite');
      expect(find.text('Your college'), findsOneWidget);
    });

    testWidgets('a used, old or foreign link leaves the normal sign-in screen', (t) async {
      await open(t);
      await link(t, 'https://one.example.test/invite/used-or-unknown');
      expect(api.previewAsked, 'used-or-unknown');
      expect(find.byType(SignInScreen), findsOneWidget);
      api.previewAsked = null;
      await link(t, 'https://other.example.test/invite/good-invite');
      expect(api.previewAsked, isNull); // never even asked
      expect(find.byType(SignInScreen), findsOneWidget);
    });

    testWidgets('Continue with Google starts the sign-in with the invite token and lands on Home', (t) async {
      await open(t, reply: {'status': 'ok', 'code': 'good'});
      await link(t, 'https://one.example.test/invite/good-invite');
      await t.tap(find.text('Continue with Google'));
      await t.pumpAndSettle();
      expect(api.lastInvite, 'good-invite');
      expect(find.byType(HomeScreen), findsOneWidget);
    });

    testWidgets('the wrong account shows the amber notice on M02 itself', (t) async {
      await open(t, reply: {'status': 'invite_mismatch'});
      await link(t, 'https://one.example.test/invite/good-invite');
      await t.tap(find.text('Continue with GitHub'));
      await t.pumpAndSettle();
      expect(find.byType(InviteScreen), findsOneWidget);
      expect(find.text('This is a different account'), findsOneWidget);
      expect(find.text('Use the account the invite was sent to, or ask your college admin to resend it to another email.'), findsOneWidget);
    });

    testWidgets('the back arrow returns to the normal sign-in screen', (t) async {
      await open(t);
      await link(t, 'https://one.example.test/invite/good-invite');
      await t.tap(find.bySemanticsLabel('Back'));
      await t.pumpAndSettle();
      expect(find.byType(SignInScreen), findsOneWidget);
    });
  });

  group('M35 splash', () {
    testWidgets('shows the board wording first, then moves on after the set time', (t) async {
      await open(t, splash: const Duration(milliseconds: 1500));
      expect(find.byType(SplashScreen), findsOneWidget);
      for (final text in ['Descience Open Source Club', 'An initiative of Touchmark Descience Pvt Ltd']) {
        expect(find.text(text), findsOneWidget, reason: text);
      }
      expect(find.textContaining('DOS Club', findRichText: true), findsWidgets);
      expect(t.getSize(find.byType(Image)), const Size(132, 132));
      final title = t.widget<RichText>(find.byWidgetPredicate((w) => w is RichText && w.text.toPlainText() == 'DOS Club One'));
      expect(title.text.style!.fontSize, 30);
      expect(title.text.style!.fontWeight, FontWeight.w600);
      await t.pump(const Duration(milliseconds: 1600));
      await t.pumpAndSettle();
      expect(find.byType(SplashScreen), findsNothing);
      expect(find.byType(SignInScreen), findsOneWidget);
    });
  });

  group('pictures (light and dark)', () {
    Future<void> precache(WidgetTester t) async {
      await t.runAsync(() async {
        for (final e in find.byType(Image).evaluate()) {
          await precacheImage((e.widget as Image).image, e);
        }
      });
      await t.pumpAndSettle();
    }

    for (final mode in [ThemeMode.light, ThemeMode.dark]) {
      testWidgets('M02 ${mode.name} with the wrong-account notice', (t) async {
        await open(t, reply: {'status': 'invite_mismatch'}, mode: mode, scale: 2);
        await link(t, 'https://one.example.test/invite/good-invite');
        await t.tap(find.text('Continue with GitHub'));
        await t.pumpAndSettle();
        await precache(t);
        await expectLater(find.byType(MaterialApp), matchesGoldenFile('goldens/m02_${mode.name}.png'));
      });
      testWidgets('M35 ${mode.name}', (t) async {
        await open(t, mode: mode, scale: 2, splash: const Duration(seconds: 5));
        await precache(t);
        await expectLater(find.byType(MaterialApp), matchesGoldenFile('goldens/m35_${mode.name}.png'));
        await t.pump(const Duration(seconds: 6)); // let the splash timer finish
      });
    }
  });
}
