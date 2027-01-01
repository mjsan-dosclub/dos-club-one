import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/widgets.dart';
import 'package:one/screens/about_screen.dart';
import 'package:one/screens/accomplishments_screen.dart';
import 'package:one/screens/certifications_screen.dart';
import 'package:one/screens/education_screen.dart';
import 'package:one/screens/internships_screen.dart';
import 'package:one/screens/personal_screen.dart';
import 'package:one/screens/projects_screen.dart';
import 'package:one/screens/tools_screen.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// DC-377: changes are never lost silently, Save stays on screen, the app keeps your tab, Android Back goes Home first.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  void phone(WidgetTester t) {
    t.view.physicalSize = const Size(390 * 3, 844 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
  }

  Future<void> tap(WidgetTester t, Finder f) async {
    await t.ensureVisible(f);
    await t.pumpAndSettle();
    await t.tap(f);
    await t.pumpAndSettle();
  }

  final forms = <(String, Widget Function(VoidCallback), String?, String)>[
    ('Projects', (b) => ProjectsScreen(onBack: b), 'Add project', 'Save'),
    ('Education', (b) => EducationScreen(onBack: b), 'Add education', 'Save'),
    ('Internships', (b) => InternshipsScreen(onBack: b), 'Add internship', 'Save'),
    ('Certifications', (b) => CertificationsScreen(onBack: b), 'Add certification', 'Save'),
    ('Accomplishments', (b) => AccomplishmentsScreen(onBack: b), 'Add accomplishment', 'Save'),
    ('Key skills & tools', (b) => ToolsScreen(onBack: b), 'Add skill / tool', 'Save'),
    ('Personal details', (b) => PersonalScreen(onBack: b), null, 'Save personal details'),
    ('Headline & summary', (b) => AboutScreen(onBack: b), null, 'Save headline & summary'),
  ];

  for (final (name, screen, add, save) in forms) {
    testWidgets('FRM $name: Save stays on screen, and leaving with something typed asks first', (t) async {
      phone(t);
      await t.pumpWidget(ProviderScope(
        overrides: [apiProvider.overrideWithValue(FakeApi()), sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1')],
        child: MaterialApp(
          theme: oneTheme(Brightness.light),
          home: Builder(builder: (context) => Scaffold(body: TextButton(onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (ctx) => screen(() => Navigator.of(ctx).pop()))), child: const Text('open')))),
        ),
      ));
      await tap(t, find.text('open'));
      if (add != null) await tap(t, find.widgetWithText(OneButton, add));
      final button = find.widgetWithText(OneButton, save);
      expect(t.getBottomLeft(button).dy, lessThanOrEqualTo(844), reason: 'visible without scrolling');

      // nothing typed: Back just leaves
      await tap(t, find.bySemanticsLabel('Back'));
      expect(find.text('open'), findsOneWidget);
      await tap(t, find.text('open'));
      if (add != null) await tap(t, find.widgetWithText(OneButton, add));

      await t.enterText(find.byType(TextField).first, 'typed here');
      await t.pumpAndSettle();
      for (final leave in <Future<void> Function()>[() => tap(t, find.bySemanticsLabel('Back')), () async {
        await t.binding.handlePopRoute();
        await t.pumpAndSettle();
      }]) {
        await leave();
        expect(find.text('Leave without saving?'), findsOneWidget);
        await tap(t, find.text('Stay'));
        expect(find.text('typed here'), findsOneWidget);
      }
      await tap(t, find.bySemanticsLabel('Back'));
      await tap(t, find.text('Leave without saving'));
      expect(find.text('open'), findsOneWidget);
    });
  }

  Future<void> app(WidgetTester t) async {
    phone(t);
    await t.pumpWidget(ProviderScope(
      overrides: [apiProvider.overrideWithValue(FakeApi()), sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'), ...lockOverrides()],
      child: const OneApp(themeMode: ThemeMode.light),
    ));
    await t.pumpAndSettle();
  }

  bool chosen(WidgetTester t, String tab) => find.byWidgetPredicate((w) => w is Semantics && w.properties.label == tab && w.properties.selected == true).evaluate().isNotEmpty;
  bool onTab(WidgetTester t, String name) => t.widget<Semantics>(find.ancestor(of: find.byKey(ValueKey('tab-$name')), matching: find.byType(Semantics)).first).properties.selected == true;

  testWidgets('NAV-1 Android Back goes to Home first, from every other bottom tab', (t) async {
    await app(t);
    for (final tab in ['Events', 'Skills', 'Hackathons', 'More']) {
      await tap(t, find.text(tab).last);
      expect(chosen(t, tab), isTrue);
      await t.binding.handlePopRoute();
      await t.pumpAndSettle();
      expect(chosen(t, 'Home'), isTrue, reason: tab);
    }
  });

  testWidgets('NAV-2 the app keeps your tab after another section or a hackathon', (t) async {
    await app(t);
    await tap(t, find.text('Skills').last);
    await tap(t, find.byKey(const ValueKey('tab-Career')));
    await tap(t, find.text('Hackathons').last);
    await tap(t, find.byKey(const ValueKey('tab-Saved')));
    await tap(t, find.text('Skills').last);
    expect(onTab(t, 'Career'), isTrue);
    await tap(t, find.text('Hackathons').last);
    expect(onTab(t, 'Saved'), isTrue);
  });

  testWidgets('FRM My profile: Back, a bottom tab and Android Back all ask first', (t) async {
    await app(t);
    await tap(t, find.text('More').last);
    await tap(t, find.text('My profile'));
    await t.enterText(find.byType(TextField).first, '9000000009');
    await t.pumpAndSettle();
    for (final leave in <Future<void> Function()>[() => tap(t, find.bySemanticsLabel('Back')), () => tap(t, find.text('Events').last), () async {
      await t.binding.handlePopRoute();
      await t.pumpAndSettle();
    }]) {
      await leave();
      expect(find.text('Leave without saving?'), findsOneWidget);
      await tap(t, find.text('Stay'));
      expect(find.text('9000000009'), findsOneWidget);
    }
    await tap(t, find.bySemanticsLabel('Back'));
    await tap(t, find.text('Leave without saving'));
    expect(find.text('Save changes'), findsNothing);
  });
}
