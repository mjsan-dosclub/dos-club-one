import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/tokens.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Board M37 (Appearance). Opened from the Theme row in Settings; the choice is kept on this phone only.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  Future<void> open(WidgetTester t, {ThemeMode mode = ThemeMode.light}) async {
    SharedPreferences.setMockInitialValues({});
    t.view.physicalSize = const Size(390 * 3, 2800);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    await t.pumpWidget(ProviderScope(
      overrides: [apiProvider.overrideWithValue(FakeApi()), sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'), browserProvider.overrideWithValue(FakeBrowser(() => {})), ...lockOverrides()],
      child: OneApp(themeMode: mode),
    ));
    await t.pumpAndSettle();
    await t.tap(find.text('More'));
    await t.pumpAndSettle();
    await t.tap(find.text('Settings'));
    await t.pumpAndSettle();
    await t.ensureVisible(find.text('Theme'));
    await t.tap(find.text('Theme'));
    await t.pumpAndSettle();
  }

  testWidgets('shows the board wording', (t) async {
    await open(t);
    for (final text in ['Appearance', 'Choose how DOS Club One looks on this phone.', 'Match my phone', 'Follows your phone setting, day or night', 'Light', 'Always light', 'Dark', 'Easier on the eyes at night, saves battery on OLED screens', 'Saved on this phone', 'Your choice is remembered on this device. Sign in on another phone and it follows that phone.', 'Save']) {
      expect(find.text(text), findsWidgets, reason: text);
    }
  });

  testWidgets('a choice is only kept after Save, then Settings shows it', (t) async {
    await open(t);
    await t.tap(find.text('Dark'));
    await t.pumpAndSettle();
    expect((await SharedPreferences.getInstance()).getString('theme.mode'), isNull);
    await t.tap(find.text('Save'));
    await t.pumpAndSettle();
    expect((await SharedPreferences.getInstance()).getString('theme.mode'), 'dark');
    expect(find.text('Choose how DOS Club One looks on this phone.'), findsNothing);
    await t.ensureVisible(find.text('Theme'));
    expect(find.text('Dark'), findsOneWidget);
  });

  testWidgets('Back leaves the choice unchanged; Match my phone clears it', (t) async {
    await open(t);
    await t.tap(find.text('Light'));
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    expect((await SharedPreferences.getInstance()).getString('theme.mode'), isNull);
    await t.ensureVisible(find.text('Theme'));
    await t.tap(find.text('Theme'));
    await t.pumpAndSettle();
    await t.tap(find.text('Dark'));
    await t.tap(find.text('Save'));
    await t.pumpAndSettle();
    await t.ensureVisible(find.text('Theme'));
    await t.tap(find.text('Theme'));
    await t.pumpAndSettle();
    await t.tap(find.text('Match my phone'));
    await t.tap(find.text('Save'));
    await t.pumpAndSettle();
    expect((await SharedPreferences.getInstance()).getString('theme.mode'), isNull);
  });

  testWidgets('dark mode uses the dark tokens', (t) async {
    await open(t, mode: ThemeMode.dark);
    expect(t.widget<Text>(find.text('Choose how DOS Club One looks on this phone.')).style!.color, OneColors.dark.muted);
  });
}
