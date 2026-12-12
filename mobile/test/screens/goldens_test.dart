import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/auth_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Pictures of the built screens at the board size (390 x 844), kept next to the tests so a change in look shows up in review.
/// Regenerate on purpose with: flutter test --update-goldens test/screens/goldens_test.dart
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  Future<void> shot(WidgetTester t, String name, ThemeMode mode, {FakeApi? api, MemoryStore? store, Map<String, String>? reply, Future<void> Function()? act}) async {
    t.view.physicalSize = const Size(390 * 2, 844 * 2);
    t.view.devicePixelRatio = 2;
    addTearDown(t.view.reset);
    await t.pumpWidget(ProviderScope(
      overrides: [
        ...lockOverrides(),
        apiProvider.overrideWithValue(api ?? FakeApi()),
        sessionStoreProvider.overrideWithValue(store ?? MemoryStore()),
        browserProvider.overrideWithValue(FakeBrowser(() => reply ?? {})),
      ],
      child: OneApp(themeMode: mode),
    ));
    await t.pumpAndSettle();
    if (act != null) {
      await act();
      await t.pumpAndSettle();
    }
    // Pictures load asynchronously; wait for every Image on screen so the saved picture shows logos and icons.
    await t.runAsync(() async {
      for (final e in find.byType(Image).evaluate()) {
        await precacheImage((e.widget as Image).image, e);
      }
    });
    await t.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('goldens/$name.png'));
  }

  for (final mode in [ThemeMode.light, ThemeMode.dark]) {
    final n = mode.name;
    testWidgets('Main $n', (t) => shot(t, 'main_$n', mode));
    testWidgets('M04 not enrolled $n', (t) async {
      await shot(t, 'm04_not_enrolled_$n', mode, reply: {'status': 'not_enrolled'}, act: () async {
        await t.tap(find.text('Continue with Google'));
      });
    });
    testWidgets('M05 other device $n', (t) async {
      await shot(t, 'm05_other_device_$n', mode, reply: {'status': 'other_device', 'code': 'good', 'device': 'Chrome on Windows'}, act: () async {
        await t.tap(find.text('Continue with Google'));
      });
    });
    testWidgets('M36 no connection $n', (t) async {
      final api = FakeApi()..meResult = const MeResult.failed(MeFailure.offline);
      await shot(t, 'm36_offline_$n', mode, api: api, store: MemoryStore()..token = 't');
    });
  }
}
