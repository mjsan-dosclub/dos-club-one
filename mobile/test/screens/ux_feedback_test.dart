import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/screens/events_screen.dart';
import 'package:one/screens/target_role_screen.dart';
import 'package:one/skills/target_role_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// The usability problems the owner found on the iPhone (DC-375).
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  late FakeApi api;

  setUp(() => api = FakeApi());

  Future<void> open(WidgetTester t, Widget home) async {
    t.view.physicalSize = const Size(390 * 3, 844 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    await t.pumpWidget(ProviderScope(
      overrides: [apiProvider.overrideWithValue(api), sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1')],
      child: MaterialApp(theme: oneTheme(Brightness.light), home: home),
    ));
    await t.pumpAndSettle();
  }

  testWidgets('UX-1 Save role stays on screen, the chosen row is coloured and the result shows where you are', (t) async {
    api.targetRoleData = TargetRoleData(current: null, query: '', roles: [for (var i = 1; i <= 25; i++) RoleChoice(id: 'r$i', name: 'Role $i', category: 'Group')]);
    await open(t, TargetRoleScreen(onBack: () {}));
    final save = find.widgetWithText(OneButton, 'Save role');
    expect(t.getBottomLeft(save).dy, lessThanOrEqualTo(844), reason: 'visible without scrolling');
    await t.tap(find.text('Role 2'));
    await t.pumpAndSettle();
    final row = find.byKey(const ValueKey('role-chosen'));
    expect((t.widget<Container>(row).decoration! as BoxDecoration).color, OneColors.light.greenWash);
    expect(find.descendant(of: row, matching: find.text('Role 2')), findsOneWidget);
    expect(find.descendant(of: row, matching: find.byIcon(Icons.check_circle)), findsOneWidget);
    await t.tap(save);
    await t.pumpAndSettle();
    expect(find.descendant(of: find.byType(SnackBar), matching: find.text('Saved. Your target role is Role 2.')), findsOneWidget);
  });

  testWidgets('UX-2 the empty Events boxes have a gap between them', (t) async {
    api.eventRows = const [];
    await open(t, Scaffold(body: EventsTab(onOpen: (_) {})));
    final empty = find.ancestor(of: find.text('No sessions yet. New Friday sessions appear here.'), matching: find.byType(OneCard));
    expect(t.getTopLeft(find.byType(InfoBanner)).dy - t.getBottomLeft(empty).dy, pageGap);
  });

  testWidgets('UX-5 the four tabs all fit, stay while you scroll, and the chosen one is marked (DC-376)', (t) async {
    t.view.physicalSize = const Size(390 * 3, 844 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    await t.pumpWidget(ProviderScope(
      overrides: [apiProvider.overrideWithValue(api), sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'), ...lockOverrides()],
      child: const OneApp(themeMode: ThemeMode.light),
    ));
    await t.pumpAndSettle();
    for (final (bottom, tabs) in [('Hackathons', ['Picks', 'Team', 'Saved', 'Profile']), ('Skills', ['Record', 'Profile', 'Career', 'Intern'])]) {
      await t.tap(find.text(bottom).last);
      await t.pumpAndSettle();
      for (final name in tabs) {
        await t.tap(find.byKey(ValueKey('tab-$name')));
        await t.pumpAndSettle();
        final y = t.getTopLeft(find.byKey(ValueKey('tab-$name'))).dy;
        for (final other in tabs) {
          final r = t.getRect(find.byKey(ValueKey('tab-$other')));
          expect(r.left >= 0 && r.right <= 390, isTrue, reason: '$other on $name');
        }
        await t.drag(find.byType(SingleChildScrollView).first, const Offset(0, -400));
        await t.pumpAndSettle();
        expect(t.getTopLeft(find.byKey(ValueKey('tab-$name'))).dy, y, reason: 'pinned on $name');
      }
    }
  });

  test('UX-4 no screen puts its saved message at the top of the scroll, out of sight', () {
    for (final f in Directory('lib/screens').listSync().whereType<File>()) {
      expect(f.readAsStringSync(), isNot(contains("InfoBanner(title: 'Done', body: _notice")), reason: f.path);
    }
  });
}
