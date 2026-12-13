import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/community/community_models.dart';
import 'package:one/core/tokens.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Board M12 (Tips and hall of fame), DC-297.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  Future<void> open(WidgetTester t, {ThemeMode mode = ThemeMode.light, void Function(FakeApi)? setup}) async {
    t.view.physicalSize = const Size(390 * 3, 2400 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    final api = FakeApi();
    setup?.call(api);
    await t.pumpWidget(ProviderScope(
      overrides: [apiProvider.overrideWithValue(api), sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'), browserProvider.overrideWithValue(FakeBrowser(() => {})), ...lockOverrides()],
      child: OneApp(themeMode: mode),
    ));
    await t.pumpAndSettle();
    await t.tap(find.text('More'));
    await t.pumpAndSettle();
    await t.tap(find.text('Tips and hall of fame').last);
    await t.pumpAndSettle();
  }

  testWidgets('M12 shows the board wording, the tips and the hall of fame', (t) async {
    await open(t);
    for (final text in [
      'Tips and hall of fame', 'Short takeaways from episodes, and the people who stood out.', 'Read the tests before you read the code. They tell you what the author promised.', 'EP 20', 'EP 21', 'EP 19',
      'Hall of fame · EP 20', 'FIRST TO REGISTER', 'Student A', 'STAYED THE LONGEST', 'Student B', 'INTERACTED THE MOST', 'Student C',
    ]) {
      expect(find.text(text), findsWidgets, reason: text);
    }
    expect(find.text('Sample College'), findsNWidgets(3));
    expect(find.text('S'), findsNWidgets(3));
    expect(t.widget<Text>(find.text('Tips and hall of fame').last).style!.fontSize, 26);
    expect(t.widget<Text>(find.text('Hall of fame · EP 20')).style!.fontSize, 17);
  });

  testWidgets('empty lists say so; a tip without an episode has no chip', (t) async {
    await open(t, setup: (a) => a.communityData = const CommunityData(tips: [CommunityTip(text: 'Only a tip', episode: null)], hallEpisode: null, awards: []));
    expect(find.text('Only a tip'), findsOneWidget);
    expect(find.textContaining('EP '), findsNothing);
    expect(find.text('Hall of fame'), findsOneWidget);
    expect(find.textContaining('No one is featured yet.'), findsOneWidget);
  });

  testWidgets('no tips shows the empty line', (t) async {
    await open(t, setup: (a) => a.communityData = const CommunityData(tips: [], hallEpisode: null, awards: []));
    expect(find.text('No tips yet. The team adds a short takeaway after each session.'), findsOneWidget);
  });

  testWidgets('offline card then Back to More', (t) async {
    await open(t, setup: (a) => a.communityError = const HomeUnavailable());
    expect(find.text('Try again'), findsOneWidget);
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    expect(find.text('Sign out'), findsOneWidget);
  });

  testWidgets('dark tokens', (t) async {
    await open(t, mode: ThemeMode.dark);
    expect(t.widget<Text>(find.text('Short takeaways from episodes, and the people who stood out.')).style!.color, OneColors.dark.muted);
  });
}
