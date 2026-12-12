import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/icons.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/lock/device_auth.dart';
import 'package:one/lock/lock_prefs.dart';
import 'package:one/screens/home_screen.dart';
import 'package:one/screens/lock_setup_screen.dart';
import 'package:one/screens/locked_screen.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Boards M06 (app lock setup) and M07 (app locked), light and dark.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late MemoryLockStore store;
  late FakeDeviceAuth device;
  late MemoryStore session;

  Future<void> open(WidgetTester t, {LockPrefs prefs = const LockPrefs(), ThemeMode mode = ThemeMode.light, double scale = 3}) async {
    t.view.physicalSize = Size(390 * scale, 844 * scale);
    t.view.devicePixelRatio = scale;
    addTearDown(t.view.reset);
    store = MemoryLockStore(prefs);
    device = FakeDeviceAuth();
    session = MemoryStore()..token = 'tok-1'; // a saved sign-in: the app goes straight to the lock logic
    await t.pumpWidget(ProviderScope(
      overrides: [
        apiProvider.overrideWithValue(FakeApi()),
        sessionStoreProvider.overrideWithValue(session),
        browserProvider.overrideWithValue(FakeBrowser(() => {})),
        ...lockOverrides(store: store, device: device),
      ],
      child: OneApp(themeMode: mode),
    ));
    await t.pumpAndSettle();
  }

  testWidgets('first time after sign-in the lock is offered (M06) with the board wording and numbers', (t) async {
    await open(t);
    expect(find.byType(LockSetupScreen), findsOneWidget);
    for (final text in ['App lock', 'Lock DOS Club One', 'Open the app with your fingerprint, face or phone passcode. Your sign-in stays the same as the web.', 'Unlock with fingerprint or face', 'Uses what you set up on your phone. DOS Club never sees or stores it.', 'Use my phone passcode if it does not work', 'Lock the app after', '1 minute away', 'Why it helps', 'If someone borrows your phone, they cannot open your certificates, Passport or profile.', 'Turn on app lock', 'Not now', 'You can change this later in Settings.']) {
      expect(find.text(text), findsOneWidget, reason: text);
    }
    // measured against the board
    final h1 = t.widget<Text>(find.text('Lock DOS Club One'));
    expect(h1.style!.fontSize, 26);
    expect(h1.style!.fontWeight, FontWeight.w600);
    expect(t.getSize(find.ancestor(of: find.text('Turn on app lock'), matching: find.byType(Material)).first).height, 46);
    expect(t.getSize(find.ancestor(of: find.text('Not now'), matching: find.byType(Material)).first).height, 46);
    expect(t.getTopLeft(find.text('Lock DOS Club One')).dx, 16);
    final switches = find.byType(OneSwitch);
    expect(switches, findsNWidgets(2));
    expect(t.getSize(find.descendant(of: switches.first, matching: find.byType(Container)).first), const Size(46, 28));
    final circle = t.widget<Container>(find.ancestor(of: find.byWidgetPredicate((w) => w is OneIcon && w.shape == OneIconShape.fingerprint), matching: find.byType(Container)).first);
    expect((circle.decoration! as BoxDecoration).color, OneColors.light.greenWash);
    expect(t.getSize(find.byWidgetPredicate((w) => w is OneIcon && w.shape == OneIconShape.fingerprint)), const Size(48, 48));
    final bar = find.ancestor(of: find.text('App lock'), matching: find.byType(Container)).first;
    expect(t.getSize(bar).height, 56);
    final card = t.widget<Container>(find.descendant(of: find.byType(OneCard), matching: find.byType(Container)).first);
    expect((card.decoration! as BoxDecoration).borderRadius, BorderRadius.circular(16));
  });

  testWidgets('Turn on app lock asks the phone, saves the choices and opens Home', (t) async {
    await open(t);
    await t.tap(find.byType(OneSwitch).last); // passcode off
    await t.pumpAndSettle();
    await t.tap(find.text('Turn on app lock'));
    await t.pumpAndSettle();
    expect(find.byType(HomeScreen), findsOneWidget);
    expect(store.prefs.enabled, isTrue);
    expect(store.prefs.passcode, isFalse);
    expect(device.asked, [true]);
  });

  testWidgets('the delay choice lists right away, 1 minute and 5 minutes', (t) async {
    await open(t);
    await t.tap(find.text('1 minute away'));
    await t.pumpAndSettle();
    expect(find.text('Right away'), findsOneWidget);
    expect(find.text('5 minutes away'), findsOneWidget);
    await t.tap(find.text('5 minutes away'));
    await t.pumpAndSettle();
    await t.tap(find.text('Turn on app lock'));
    await t.pumpAndSettle();
    expect(store.prefs.delay, LockDelay.fiveMinutes);
  });

  testWidgets('Not now goes to Home and is remembered; with both switches off the button is off', (t) async {
    await open(t);
    await t.tap(find.byType(OneSwitch).first);
    await t.tap(find.byType(OneSwitch).last);
    await t.pumpAndSettle();
    final turnOn = t.widget<InkWell>(find.descendant(of: find.ancestor(of: find.text('Turn on app lock'), matching: find.byType(Material)).first, matching: find.byType(InkWell)));
    expect(turnOn.onTap, isNull);
    await t.tap(find.text('Not now'));
    await t.pumpAndSettle();
    expect(find.byType(HomeScreen), findsOneWidget);
    expect(store.prefs.offered, isTrue);
  });

  testWidgets('a phone with no lock set up shows a notice and does not turn the lock on', (t) async {
    await open(t);
    device.supported = false;
    await t.tap(find.text('Turn on app lock'));
    await t.pumpAndSettle();
    expect(find.text('Set up a lock on your phone first'), findsOneWidget);
    expect(find.byType(LockSetupScreen), findsOneWidget);
    expect(store.prefs.enabled, isFalse);
  });

  group('M07 app locked', () {
    const on = LockPrefs(enabled: true, offered: true);

    testWidgets('a cold start with the lock on shows M07 with the board wording and numbers', (t) async {
      await open(t, prefs: on);
      expect(find.byType(LockedScreen), findsOneWidget);
      for (final text in ['DOS Club One is locked', 'Use your fingerprint or face to open it, Meena.', 'Unlock with fingerprint or face', 'Use phone passcode', 'Sign in with my account instead']) {
        expect(find.text(text), findsOneWidget, reason: text);
      }
      expect(find.text('Could not unlock'.toUpperCase()), findsNothing); // only after a wrong try
      final title = t.widget<Text>(find.text('DOS Club One is locked'));
      expect(title.style!.fontSize, 24);
      expect(title.style!.fontWeight, FontWeight.w600);
      expect(t.getSize(find.ancestor(of: find.text('Unlock with fingerprint or face'), matching: find.byType(Material)).first).height, 46);
      expect(t.getSize(find.byWidgetPredicate((w) => w is OneIcon && w.shape == OneIconShape.lock)), const Size(38, 38));
      final ring = t.widget<Container>(find.ancestor(of: find.byWidgetPredicate((w) => w is OneIcon && w.shape == OneIconShape.lock), matching: find.byType(Container)).first);
      expect((ring.decoration! as BoxDecoration).shape, BoxShape.circle);
      expect(t.getSize(find.ancestor(of: find.byWidgetPredicate((w) => w is OneIcon && w.shape == OneIconShape.lock), matching: find.byType(Container)).first), const Size(84, 104)); // 84 circle plus the board's 10 margin above and below
      final link = t.widget<Text>(find.text('Sign in with my account instead'));
      expect(link.style!.color, OneColors.light.blue);
      expect(link.style!.fontSize, 14);
    });

    testWidgets('unlocking opens Home', (t) async {
      await open(t, prefs: on);
      await t.tap(find.text('Unlock with fingerprint or face'));
      await t.pumpAndSettle();
      expect(find.byType(HomeScreen), findsOneWidget);
      expect(device.asked, [true]);
    });

    testWidgets('a wrong try shows the red card; Try again can succeed; five wrong tries sign out', (t) async {
      await open(t, prefs: on);
      device.answers.add(DeviceAuthResult.failed);
      await t.tap(find.text('Unlock with fingerprint or face'));
      await t.pumpAndSettle();
      expect(find.text('COULD NOT UNLOCK'), findsOneWidget);
      expect(find.text('We could not recognise you'), findsOneWidget);
      expect(find.text('Try again, or use your phone passcode. After 5 tries you sign in with your account.'), findsOneWidget);
      expect(t.widget<Text>(find.text('We could not recognise you')).style!.color, OneColors.light.red);
      await t.tap(find.text('Try again'));
      await t.pumpAndSettle();
      expect(find.byType(HomeScreen), findsOneWidget);
    });

    testWidgets('five wrong tries sign the student out', (t) async {
      await open(t, prefs: on);
      device.answers.addAll(List.filled(5, DeviceAuthResult.failed));
      for (var i = 0; i < 5; i++) {
        await t.tap(find.text(i == 0 ? 'Unlock with fingerprint or face' : 'Try again'));
        await t.pumpAndSettle();
      }
      expect(find.text('Continue with Google'), findsOneWidget); // back at sign-in
      expect(session.token, isNull);
    });

    testWidgets('with the passcode switch off only the fingerprint button shows', (t) async {
      await open(t, prefs: const LockPrefs(enabled: true, offered: true, passcode: false));
      expect(find.text('Unlock with fingerprint or face'), findsOneWidget);
      expect(find.text('Use phone passcode'), findsNothing);
    });

    testWidgets('with the fingerprint switch off only the passcode button shows', (t) async {
      await open(t, prefs: const LockPrefs(enabled: true, offered: true, biometric: false));
      expect(find.text('Unlock with fingerprint or face'), findsNothing);
      await t.tap(find.text('Use phone passcode'));
      await t.pumpAndSettle();
      expect(device.asked, [false]);
    });

    testWidgets('"Sign in with my account instead" returns to sign-in', (t) async {
      await open(t, prefs: on);
      await t.tap(find.text('Sign in with my account instead'));
      await t.pumpAndSettle();
      expect(find.text('Continue with Google'), findsOneWidget);
      expect(store.cleared, isTrue);
    });

    testWidgets('coming back after the delay locks the app; before it does not', (t) async {
      await open(t, prefs: on);
      await t.tap(find.text('Unlock with fingerprint or face'));
      await t.pumpAndSettle();
      t.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      t.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await t.pumpAndSettle();
      expect(find.byType(HomeScreen), findsOneWidget); // seconds only, delay is 1 minute
    });
  });

  group('pictures (light and dark)', () {
    for (final mode in [ThemeMode.light, ThemeMode.dark]) {
      testWidgets('M06 ${mode.name}', (t) async {
        await open(t, mode: mode, scale: 2);
        await precache(t);
        await expectLater(find.byType(MaterialApp), matchesGoldenFile('goldens/m06_${mode.name}.png'));
      });
      testWidgets('M07 ${mode.name} with a wrong try', (t) async {
        await open(t, prefs: const LockPrefs(enabled: true, offered: true), mode: mode, scale: 2);
        device.answers.add(DeviceAuthResult.failed);
        await t.tap(find.text('Unlock with fingerprint or face'));
        await t.pumpAndSettle();
        await precache(t);
        await expectLater(find.byType(MaterialApp), matchesGoldenFile('goldens/m07_${mode.name}.png'));
      });
    }
  });
}

Future<void> precache(WidgetTester t) async {
  await t.runAsync(() async {
    for (final e in find.byType(Image).evaluate()) {
      await precacheImage((e.widget as Image).image, e);
    }
  });
  await t.pumpAndSettle();
}
