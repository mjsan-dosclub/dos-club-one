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

  testWidgets('welcome screen links open the OSF page, the privacy page and the contact address', (t) async {
    phone(t);
    await t.pumpWidget(build({}));
    await t.pumpAndSettle();
    await t.tap(find.text('Join through Open Source Friday ↗'));
    await t.tap(find.text('Privacy'));
    await t.tap(find.text('Help'));
    expect(opened, [OneLinks.joinOsf, OneLinks.privacy, OneLinks.contact]);
    expect(OneLinks.joinOsf.toString(), 'https://osf.descienceosclub.com');
    expect(OneLinks.privacy.toString(), 'https://osf.descienceosclub.com/privacy-policy');
    expect(OneLinks.contact.toString(), 'mailto:mohan@touchmarkdes.com');
  });

  testWidgets('blocked card buttons open the OSF page and the contact address', (t) async {
    phone(t);
    await t.pumpWidget(build({'status': 'not_enrolled'}));
    await t.pumpAndSettle();
    await t.tap(find.text('Continue with Google'));
    await t.pumpAndSettle();
    await t.tap(find.text('Join on OSF'));
    await t.tap(find.text('Contact support'));
    expect(opened, [OneLinks.joinOsf, OneLinks.contact]);
  });
}
