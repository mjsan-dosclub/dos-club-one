import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/core/links.dart';
import 'package:one/core/tokens.dart';
import 'package:one/hackathons/hackathons_models.dart';
import 'package:one/skills/tools_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Boards M18, M20 and M24 (Hackathons), DC-301. Read only; changes open the website.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late FakeApi api;
  late List<Uri> opened;

  Future<void> start(WidgetTester t, {ThemeMode mode = ThemeMode.light, void Function(FakeApi)? setup}) async {
    t.view.physicalSize = const Size(390 * 3, 3600);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    api = FakeApi();
    setup?.call(api);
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
        ...lockOverrides(),
      ],
      child: OneApp(themeMode: mode),
    ));
    await t.pumpAndSettle();
    await t.tap(find.text('Hackathons').last);
    await t.pumpAndSettle();
  }

  HackathonsData withPicks(List<HackCard> picks, {List<String>? interests}) => HackathonsData(webUrl: 'https://one.example.test/zing', interests: interests ?? const ['Education'], picks: picks);

  testWidgets('M18 Aha picks: interests, cards with reasons, steps and team match', (t) async {
    await start(t);
    for (final text in [
      'Hackathons', 'We find the hackathons and the people.', 'Picks', 'Team', 'Saved', 'Profile', 'Aha picks', 'YOUR INTERESTS', '✓ Education', '✓ AI and ML', 'Suggestions on', 'Edit interests',
      'The ones that make you say: this is what I was looking for.', 'Sample Hackathon One', 'Sample Organizer', 'Online', 'Open', 'Beginner-friendly', 'WHY IT FITS YOU', 'Built around education, your top interest',
      'Sample Hackathon Two', 'In person', 'Upcoming', 'YOUR FIRST HACKATHON, IN THREE SMALL STEPS', 'STEP 1', 'Save one that excites you', 'Meet your team', 'Practise your pitch', 'People who complement you', 'Open team match',
    ]) {
      expect(find.text(text), findsWidgets, reason: text);
    }
    expect(find.text('View and plan'), findsNWidgets(2));
  });

  testWidgets('Edit interests and Open team match go to their panes', (t) async {
    await start(t);
    await t.tap(find.text('Edit interests'));
    await t.pumpAndSettle();
    expect(find.text('What lights you up?'), findsOneWidget);
    await t.tap(find.byKey(const ValueKey('tab-Picks')));
    await t.pumpAndSettle();
    await t.ensureVisible(find.text('Open team match'));
    await t.tap(find.text('Open team match'));
    await t.pumpAndSettle();
    expect(find.text('Your best matches'), findsOneWidget);
    expect(opened, isEmpty);
  });

  testWidgets('the bookmark saves and unsaves in the app, and the tile shows the saved state (DC-330)', (t) async {
    await start(t);
    // the bookmarks only: the Saved tab has the same word
    Finder mark(String l) => find.byWidgetPredicate((w) => w is Semantics && w.properties.label == l);
    expect(mark('Saved'), findsOneWidget);
    expect(mark('Save'), findsOneWidget);
    await t.tap(mark('Save'));
    await t.pumpAndSettle();
    expect(api.savesSent.single, (hackathonId: 'h1', on: true));
    expect(mark('Saved'), findsNWidgets(2));
    await t.tap(mark('Saved').first);
    await t.pumpAndSettle();
    expect(api.savesSent.last, (hackathonId: 'h1', on: false));
    expect(mark('Save'), findsOneWidget);
    expect(opened, isEmpty, reason: 'the website is not opened');
  });

  testWidgets('a failed save puts the bookmark back and says what happened, why and what to do', (t) async {
    final cases = <(ItemSaveResult, String, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'This hackathon is no longer listed.'), 'Not saved', 'This hackathon is no longer listed. Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Not saved', 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'Not saved', 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, title, body) in cases) {
      await t.pumpWidget(const SizedBox());
      await start(t, setup: (a) => a.toolResult = result);
      await t.tap(find.bySemanticsLabel('Save'));
      await t.pumpAndSettle();
      expect(find.text(title), findsWidgets, reason: body);
      expect(find.text(body), findsOneWidget, reason: body);
      expect(find.bySemanticsLabel('Save'), findsOneWidget, reason: 'the bookmark is back to unsaved');
    }
  });

  testWidgets('M24 no interests, no match and could-not-load states', (t) async {
    await start(t, setup: (a) => a.hackData = withPicks(const [], interests: const []));
    expect(find.text('NO INTERESTS YET'), findsOneWidget);
    expect(find.text('Tell us what lights you up'), findsOneWidget);
    expect(find.text('Pick a few interests and we will find hackathons made for you.'), findsOneWidget);
    await t.tap(find.text('Choose interests').last);
    await t.pumpAndSettle();
    expect(find.text('What lights you up?'), findsOneWidget);
  });

  testWidgets('M24 no match right now', (t) async {
    await start(t, setup: (a) => a.hackData = withPicks(const []));
    expect(find.text('NO MATCH RIGHT NOW'), findsOneWidget);
    expect(find.text('Nothing fits this week'), findsOneWidget);
  });

  testWidgets('M24 could not load picks', (t) async {
    await start(t, setup: (a) => a.hackError = const HomeUnavailable());
    expect(find.text('COULD NOT LOAD'), findsOneWidget);
    expect(find.text('We could not load your picks'), findsOneWidget);
    expect(find.text('Nothing was lost. Your interests are safe.'), findsOneWidget);
    expect(find.text('Try again'), findsOneWidget);
  });

  testWidgets('M20 pull down refreshes the detail', (t) async {
    await start(t);
    await t.tap(find.text('View and plan').first);
    await t.pumpAndSettle();
    expect(find.text('Build something for learners.'), findsOneWidget);
    api.hackDetailData = HackDetail(webUrl: api.hackDetailData!.webUrl, card: api.hackDetailData!.card, officialUrl: api.hackDetailData!.officialUrl, place: 'Online', prize: 'INR 50,000 cash prizes', description: 'Updated text.', rewards: const [], ended: false);
    await t.fling(find.text('Build something for learners.'), const Offset(0, 400), 1000);
    await t.pumpAndSettle();
    expect(find.text('Updated text.'), findsOneWidget);
  });

  testWidgets('M20 detail: facts, rewards, co-pilot, team, why and next step', (t) async {
    await start(t);
    await t.tap(find.text('View and plan').first);
    await t.pumpAndSettle();
    for (final text in [
      'Hackathon', '← Find your zing', 'Sample Hackathon One', 'Starts', '12 Jan 2027', 'Ends', '14 Jan 2027', 'Registration deadline', '8 Jan 2027', 'Format', 'Place', 'Prize', 'INR 50,000 cash prizes',
      'About this hackathon', 'Build something for learners.', 'Tracks and rewards', 'Plan it with the Co-Pilot', 'Brainstorm ideas', 'Architecture and spec', 'Pitch practice', 'Sprint planner', 'Build your team for this event',
      'Find teammates', 'WHY THIS FITS YOU', 'Online, so no travel needed', 'Based on your zing profile.', 'NEXT STEP', 'Register on the official page', 'Open official page ↗', 'Remind me before the deadline',
      "Check the organizer's rules", 'Eligibility and deadlines can change. The official page always wins.',
    ]) {
      await t.ensureVisible(find.text(text).first);
      expect(find.text(text), findsWidgets, reason: text);
    }
    expect(find.text('Registration is closed'), findsNothing);
    await t.tap(find.text('Find teammates'));
    await t.pumpAndSettle();
    expect(find.text('LOOKING FOR A TEAM FOR'), findsOneWidget, reason: 'opens the team pane in the app (DC-328)');
    t.state<NavigatorState>(find.byType(Navigator).first).pop();
    await t.pumpAndSettle();
    await t.ensureVisible(find.text('Open official page ↗'));
    await t.tap(find.text('Open official page ↗'));
    await t.tap(find.text('Remind me before the deadline'));
    await t.pumpAndSettle();
    expect(find.text('Deadline reminder for saved ones'), findsOneWidget, reason: 'opens Saved and alerts in the app (DC-329)');
    expect(opened.map((u) => u.toString()), ['https://organizer.example.test/one']);
  });

  testWidgets('M20 back returns to the picks; closed event shows the closed card', (t) async {
    await start(t, setup: (a) => a.hackDetailData = const HackDetail(webUrl: 'https://one.example.test/zing', card: HackCard(id: 'h1', title: 'Sample Hackathon One', organizer: 'Sample Organizer', format: 'ONLINE', formatLabel: 'Online', regStatus: 'CLOSED', regLabel: 'Closed', startsOn: '2027-01-12', endsOn: '2027-01-14', beginner: false, saved: false, reasons: []), officialUrl: 'https://o.example.test', place: 'Online', prize: 'Cash prize not listed', rewards: [], ended: true));
    await t.tap(find.text('View and plan').first);
    await t.pumpAndSettle();
    await t.ensureVisible(find.text('Registration is closed'));
    expect(find.text('You can still read the plan and bookmark it for next year.'), findsOneWidget);
    expect(find.text('Not listed'), findsOneWidget);
    expect(find.text('Add interests in your zing profile to see why.'), findsOneWidget);
    await t.ensureVisible(find.text('← Find your zing'));
    await t.tap(find.text('← Find your zing'));
    await t.pumpAndSettle();
    expect(find.text('Aha picks').first, findsOneWidget);
  });

  testWidgets('M24 not found and a detail load error', (t) async {
    await start(t, setup: (a) => a.hackDetailData = null);
    await t.tap(find.text('View and plan').first);
    await t.pumpAndSettle();
    expect(find.text('NOT FOUND'), findsOneWidget);
    expect(find.text('This hackathon is no longer listed'), findsOneWidget);
    await t.tap(find.text('Back to Find your zing'));
    await t.pumpAndSettle();
    expect(find.text('Sample Hackathon One'), findsOneWidget);
  });

  testWidgets('a detail load error shows the offline card', (t) async {
    await start(t, setup: (a) => a.hackDetailError = const HomeUnavailable());
    await t.tap(find.text('View and plan').first);
    await t.pumpAndSettle();
    expect(find.text('Try again'), findsOneWidget);
  });

  testWidgets('dark mode uses the dark tokens', (t) async {
    await start(t, mode: ThemeMode.dark);
    expect(t.widget<Text>(find.text('We find the hackathons and the people.')).style!.color, OneColors.dark.muted);
  });
}
