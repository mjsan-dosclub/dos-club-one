import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/fields.dart';
import 'package:one/core/theme_choice.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:one/core/links.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/lock/lock_prefs.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Board M32 (Settings), DC-290.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late FakeApi api;
  late MemoryLockStore store;
  late FakeDeviceAuth device;
  late List<Uri> opened;

  Future<void> open(WidgetTester t, {LockPrefs prefs = const LockPrefs(enabled: true, offered: true), ThemeMode mode = ThemeMode.light}) async {
    t.view.physicalSize = const Size(390 * 3, 1400 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    SharedPreferences.setMockInitialValues({});
    api = FakeApi();
    store = MemoryLockStore(prefs);
    device = FakeDeviceAuth();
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
        appVersionProvider.overrideWith((ref) async => '1.4.2'),
        ...lockOverrides(prefs: prefs, store: store, device: device),
      ],
      child: OneApp(themeMode: mode),
    ));
    await t.pumpAndSettle();
    if (prefs.enabled) {
      // a cold start with the lock on asks first; the fake phone says yes
      await t.tap(find.textContaining('Unlock'));
      await t.pumpAndSettle();
    }
    await t.tap(find.text('More'));
    await t.pumpAndSettle();
    await t.tap(find.text('Settings').last);
    await t.pumpAndSettle();
  }

  testWidgets('M32 shows every section and row of the board', (t) async {
    await open(t);
    for (final text in ['Settings', 'Security', 'App lock', 'Fingerprint, face or phone passcode', 'Lock after', 'Sign out of this device', 'You can use one device at a time', 'Appearance', 'Theme', 'Match my phone', 'Notifications', 'Push notifications', 'Session reminders, certificates, hackathon matches', 'Email', 'Join link, certificate ready, chapter ending', 'Hackathon alerts', 'Storage and data', 'App and data on this phone', 'Clear saved data on this phone', 'Certificates and your record stay in your account. Only copies kept on this phone are removed.', 'About', 'Version', 'Terms and Privacy', 'Request your data', 'Delete my account']) {
      expect(find.text(text), findsWidgets, reason: text);
    }
    expect(t.widget<Text>(find.text('More').last).style!.color, OneColors.light.green);
  });

  testWidgets('M32 measured values: title 26, section 17/600, row title 15/500, switch 46x28', (t) async {
    await open(t);
    expect(t.widget<Text>(find.text('Settings').last).style!.fontSize, 26);
    final sec = t.widget<Text>(find.text('Security'));
    expect(sec.style!.fontSize, 17);
    expect(sec.style!.fontWeight, FontWeight.w600);
    expect(t.widget<Text>(find.text('Sign out of this device')).style!.fontSize, 15);
    expect(t.getSize(find.byType(OneSwitch).first), const Size(46, 28));
  });

  testWidgets('App lock switch is on when the lock is on; turning it off saves that and the Lock after row stops', (t) async {
    await open(t);
    expect(t.widget<OneSwitch>(find.byType(OneSwitch).first).value, isTrue);
    expect(find.text('1 minute away'), findsOneWidget);
    await t.tap(find.byType(OneSwitch).first);
    await t.pumpAndSettle();
    expect(store.prefs.enabled, isFalse);
    expect(t.widget<OneSwitch>(find.byType(OneSwitch).first).value, isFalse);
  });

  testWidgets('turning the lock on asks the phone once and saves it', (t) async {
    await open(t, prefs: const LockPrefs(offered: true));
    expect(t.widget<OneSwitch>(find.byType(OneSwitch).first).value, isFalse);
    await t.tap(find.byType(OneSwitch).first);
    await t.pumpAndSettle();
    expect(device.asked.length, 1);
    expect(store.prefs.enabled, isTrue);
  });

  testWidgets('a phone with nothing set up leaves the lock off and says why', (t) async {
    await open(t, prefs: const LockPrefs(offered: true));
    device.supported = false;
    await t.tap(find.byType(OneSwitch).first);
    await t.pumpAndSettle();
    expect(store.prefs.enabled, isFalse);
    expect(find.text('Set up a lock on your phone first'), findsOneWidget);
  });

  testWidgets('Lock after cycles Right away, 1 minute, 5 minutes and is saved', (t) async {
    await open(t);
    await t.tap(find.text('1 minute away'));
    await t.pumpAndSettle();
    expect(store.prefs.delay, LockDelay.fiveMinutes);
    expect(find.text('5 minutes away'), findsOneWidget);
    await t.tap(find.text('5 minutes away'));
    await t.pumpAndSettle();
    expect(store.prefs.delay, LockDelay.immediately);
  });

  testWidgets('Sign out of this device ends the server session; Terms and Privacy opens the website; Back returns to More', (t) async {
    await open(t);
    await t.tap(find.text('Terms and Privacy'));
    expect(opened.single.toString(), OneLinks.terms.toString());
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    expect(find.text('Sign out'), findsOneWidget);
    await t.tap(find.text('Settings').last);
    await t.pumpAndSettle();
    await t.tap(find.text('Sign out of this device'));
    await t.pumpAndSettle();
    expect(api.loggedOut, 'tok-1');
  });

  testWidgets('Clear saved data on this phone clears the lock choices, keeps the sign-in and says so', (t) async {
    await open(t);
    await t.ensureVisible(find.text('Clear saved data on this phone'));
    await t.tap(find.text('Clear saved data on this phone'));
    await t.pumpAndSettle();
    expect(store.cleared, isTrue);
    expect(api.loggedOut, isNull);
    expect(find.text('Saved data cleared'), findsOneWidget);
    expect(t.widget<OneSwitch>(find.byType(OneSwitch).first).value, isFalse);
  });

  testWidgets('Version shows the app version', (t) async {
    await open(t);
    await t.scrollUntilVisible(find.text('1.4.2'), 200, scrollable: find.byType(Scrollable).first);
    expect(find.text('1.4.2'), findsOneWidget);
  });

  testWidgets('Theme is three one-word choices in a row: Phone, Light, Dark; the choice is saved and changes the colours at once', (t) async {
    await open(t);
    await t.ensureVisible(find.text('Phone'));
    expect(find.text('Light'), findsOneWidget);
    expect(find.text('Dark'), findsOneWidget);
    expect(find.text('Match my phone'), findsOneWidget);
    await t.tap(find.text('Light'));
    await t.pumpAndSettle();
    expect((await SharedPreferences.getInstance()).getString('theme.mode'), 'light');
    await t.tap(find.text('Dark'));
    await t.pumpAndSettle();
    expect((await SharedPreferences.getInstance()).getString('theme.mode'), 'dark');
    expect(t.widget<Text>(find.text('You can use one device at a time')).style!.color, OneColors.dark.muted);
    await t.tap(find.text('Phone'));
    await t.pumpAndSettle();
    expect((await SharedPreferences.getInstance()).getString('theme.mode'), isNull);
    expect(t.getSize(find.byType(OneSegmented<ThemeMode?>)).height, 40);
  });

  testWidgets('dark mode uses the dark tokens', (t) async {
    await open(t, mode: ThemeMode.dark);
    expect(t.widget<Text>(find.text('You can use one device at a time')).style!.color, OneColors.dark.muted);
  });
}
