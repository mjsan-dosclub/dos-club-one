import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/intro_seen.dart';
import 'package:one/core/theme_choice.dart';
import 'package:one/core/tokens.dart';
import 'package:one/screens/intro_screen.dart';
import 'package:one/screens/sign_in_screen.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Splash (owner picture for dark, owner light logo for light, DC-348) and the first-open intro slides.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late ProviderContainer box;

  Future<void> open(WidgetTester t, {ThemeMode mode = ThemeMode.light, Duration splash = Duration.zero, bool introSeen = true}) async {
    t.view.physicalSize = const Size(390 * 3, 844 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    final api = FakeApi();
    final session = MemoryStore();
    await t.pumpWidget(ProviderScope(
      overrides: [
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(session),
        browserProvider.overrideWithValue(FakeBrowser(() => const {})),
        appVersionProvider.overrideWith((ref) async => '1.4.2'),
        ...lockOverrides(splash: splash, introSeen: introSeen),
      ],
      child: OneApp(themeMode: mode),
    ));
    box = ProviderScope.containerOf(t.element(find.byType(MaterialApp)));
    if (splash == Duration.zero) await t.pumpAndSettle();
  }

  TextStyle style(WidgetTester t, String text) => t.widget<Text>(find.text(text)).style!;
  Color? lineColor(WidgetTester t) {
    final box = t.widgetList<Container>(find.byType(Container)).where((c) => c.constraints?.maxWidth == 51 && c.constraints?.maxHeight == 2);
    return box.isEmpty ? null : (box.first.decoration as BoxDecoration).color;
  }

  test('SPL-1 the splash pictures are bundled', () {
    for (final f in ['dos-club-one-dark.png', 'dos-club-one-light.png']) {
      expect(File('assets/brand/$f').existsSync(), isTrue, reason: f);
    }
  });

  testWidgets('SPL-2 dark splash follows the owner picture', (t) async {
    await open(t, mode: ThemeMode.dark, splash: const Duration(seconds: 2));
    await t.pump();
    await t.pump();
    final title = style(t, 'DOS CLUB ONE');
    expect([title.fontSize, title.fontWeight, title.color], [19, FontWeight.w700, SplashColors.darkTitle]);
    for (final w in [find.text('DOS CLUB ONE'), find.text('Descience Open Source Club'), find.byType(Image).first]) {
      expect(t.getCenter(w).dx, closeTo(195, 0.5)); // everything sits on the middle of the screen
    }
    expect([style(t, 'Descience Open Source Club').fontSize, style(t, 'Descience Open Source Club').color], [14, SplashColors.darkSub]);
    expect(lineColor(t), SplashColors.darkLine);
    expect(find.text('An initiative of Touchmark Descience Pvt Ltd'), findsOneWidget);
    expect(find.image(const AssetImage('assets/brand/dos-club-one-dark.png')), findsOneWidget); // the owner's sunflare logo
    expect(t.getSize(find.byType(Image)).width, 330);
    final ver = style(t, 'Version 1.4.2');
    expect([ver.fontSize, ver.color], [11, OneColors.dark.muted]);
    expect(t.getTopLeft(find.text('Version 1.4.2')).dy, greaterThan(t.getBottomLeft(find.text('An initiative of Touchmark Descience Pvt Ltd')).dy));
    expect(t.widget<Scaffold>(find.byType(Scaffold)).backgroundColor, SplashColors.darkBg);
    final c = OneColors.dark;
    expect(style(t, 'An initiative of Touchmark Descience Pvt Ltd').color, c.muted);
    await t.pump(const Duration(seconds: 3));
  });

  testWidgets('SPL-3 light splash uses the owner light logo', (t) async {
    await open(t, mode: ThemeMode.light, splash: const Duration(seconds: 2));
    await t.pump();
    await t.pump();
    final c = OneColors.light;
    for (final w in [find.text('DOS CLUB ONE'), find.text('Descience Open Source Club'), find.byType(Image).first]) {
      expect(t.getCenter(w).dx, closeTo(195, 0.5));
    }
    final title = style(t, 'DOS CLUB ONE');
    expect([title.fontSize, title.fontWeight, title.color], [19, FontWeight.w700, c.ink]);
    expect(style(t, 'Descience Open Source Club').color, c.muted);
    expect(lineColor(t), c.green);
    expect(find.image(const AssetImage('assets/brand/dos-club-one-light.png')), findsOneWidget);
    expect(find.text('Version 1.4.2'), findsOneWidget);
    expect(t.getTopLeft(find.text('Version 1.4.2')).dy, greaterThan(t.getBottomLeft(find.text('An initiative of Touchmark Descience Pvt Ltd')).dy));
    expect(t.widget<Scaffold>(find.byType(Scaffold)).backgroundColor, c.bg);
    await t.pump(const Duration(seconds: 3));
  });

  test('SPL-4 Android shows the same colour while the app starts, in both modes', () {
    expect(File('android/app/src/main/res/values/colors.xml').readAsStringSync(), contains('#F4F7F9'));
    expect(File('android/app/src/main/res/values-night/colors.xml').readAsStringSync(), contains('#080F12'));
    for (final d in ['drawable', 'drawable-v21']) {
      expect(File('android/app/src/main/res/$d/launch_background.xml').readAsStringSync(), contains('@color/launch_background'));
    }
  });

  testWidgets('INT-1 first open shows the slides; Next walks through; Get started goes to sign in and is remembered', (t) async {
    await open(t, introSeen: false);
    expect(find.text(introSlides[0].title), findsOneWidget);
    expect(find.text('Skip'), findsOneWidget);
    for (var i = 1; i < introSlides.length; i++) {
      await t.tap(find.text('Next'));
      await t.pumpAndSettle();
      expect(find.text(introSlides[i].title), findsOneWidget);
    }
    expect(find.text('Skip').hitTestable(), findsNothing);
    expect(find.text('Next'), findsNothing);
    await t.tap(find.text('Get started'));
    await t.pumpAndSettle();
    expect(find.byType(SignInScreen), findsOneWidget);
    expect(box.read(introSeenProvider), isTrue);
  });

  testWidgets('INT-2 Skip goes to sign in and is remembered', (t) async {
    await open(t, introSeen: false);
    await t.tap(find.text('Skip'));
    await t.pumpAndSettle();
    expect(find.byType(SignInScreen), findsOneWidget);
    expect(find.byType(IntroScreen), findsNothing);
    expect(box.read(introSeenProvider), isTrue);
  });

  testWidgets('INT-3 once seen, a new open goes straight to sign in', (t) async {
    await open(t, introSeen: true);
    expect(find.byType(IntroScreen), findsNothing);
    expect(find.byType(SignInScreen), findsOneWidget);
  });

  testWidgets('INT-4 the slides use the board look: green icon tile, 24 title, 14 muted body, primary button', (t) async {
    await open(t, introSeen: false);
    final c = OneColors.light;
    final h = style(t, introSlides[0].title);
    expect([h.fontSize, h.fontWeight, h.color], [24, FontWeight.w600, c.ink]);
    final b = style(t, introSlides[0].body);
    expect([b.fontSize, b.height, b.color], [14, 1.5, c.muted]);
    final tile = t.widgetList<Container>(find.byType(Container)).firstWhere((x) => x.constraints?.maxWidth == 96);
    expect((tile.decoration as BoxDecoration).color, c.greenWash);
    expect(t.getSize(find.text('Next')).height, greaterThan(0));
  });

  test('SPL-5 the Android start screen shows the round logo on the splash colour, on every Android version (DC-351)', () {
    for (final d in ['values-v31', 'values-night-v31']) {
      final x = File('android/app/src/main/res/$d/styles.xml').readAsStringSync();
      expect(x, contains('windowSplashScreenBackground">@color/launch_background'), reason: d);
      expect(x, contains('windowSplashScreenAnimatedIcon">@drawable/splash_logo'), reason: d);
    }
    for (final d in ['drawable', 'drawable-v21']) {
      expect(File('android/app/src/main/res/$d/launch_background.xml').readAsStringSync(), contains('@drawable/splash_logo'), reason: d);
    }
    expect(File('android/app/src/main/res/drawable-nodpi/splash_logo.png').existsSync(), isTrue);
    expect(File('android/app/src/main/res/drawable/splash_empty.xml').existsSync(), isFalse);
  });
}
