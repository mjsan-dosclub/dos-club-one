import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/core/links.dart';
import 'package:one/core/widgets.dart';
import 'package:one/hackathons/zing_models.dart';
import 'package:one/screens/accomplishments_screen.dart';
import 'package:one/skills/tools_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Boards M19, M21, M22 and M23 (Hackathons: Find your team, Requests, Saved and alerts, Zing profile), DC-304. Read only except the profile editor (DC-337).
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late FakeApi api;
  late List<Uri> opened;

  Future<void> start(WidgetTester t, String pill, {void Function(FakeApi)? setup}) async {
    t.view.physicalSize = const Size(390 * 3, 5400);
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
      child: const OneApp(themeMode: ThemeMode.light),
    ));
    await t.pumpAndSettle();
    await t.tap(find.text('Hackathons').last);
    await t.pumpAndSettle();
    await t.tap(find.byKey(ValueKey('tab-$pill')));
    await t.pumpAndSettle();
  }

  Future<void> fold(WidgetTester t, String section) async {
    final f = find.byKey(ValueKey('fold-$section'));
    await t.ensureVisible(f);
    await t.pumpAndSettle();
    await t.tap(f);
    await t.pumpAndSettle();
  }

  Future<void> tapText(WidgetTester t, String text, {bool last = false}) async {
    final f = last ? find.text(text).last : find.text(text).first;
    await t.ensureVisible(f);
    await t.pumpAndSettle();
    await t.tap(f);
    await t.pumpAndSettle();
  }

  Finder typed(String v) => find.byWidgetPredicate((w) => w is EditableText && w.controller.text == v);

  void seen(Iterable<String> texts) {
    for (final x in texts) {
      expect(find.text(x, findRichText: true), findsWidgets, reason: x);
    }
  }

  testWidgets('M21 Find your team: event, masked matches, evidence and safety', (t) async {
    await start(t, 'Team');
    seen([
      'Hackathons', 'We find the hackathons and the people.', 'LOOKING FOR A TEAM FOR', 'Sample Hackathon One', '12 to 14 Jan 2027 · Online', 'Change event', 'Your best matches',
      'Up to three teammates, shown without names. Your request goes to them for a yes or no.', 'Member A1', 'Name and college hidden', 'Matches 3 of 4 skills', 'CAN TAKE THE ROLE OF', 'Backend', 'Python', 'HOW WE FOUND THEM', 'Member B7', 'Matches 2 of 4 skills',
      'How matching stays safe', 'No search, no browsing, no list of members. Only the AI suggests.', 'Name and college stay hidden until they accept your request.', 'LinkedIn, GitHub and Discord are shared only after they accept.', 'We only use people who agreed to matching.', 'See my requests',
    ]);
    for (final x in ['SKILLS Python, SQL listed on their profile', 'HACKATHONS In their accomplishments: 2, the last in Sep 2026', 'INTEREST Education, like you', 'CLUB Attended 9 club sessions']) {
      expect(find.textContaining(x, findRichText: true), findsOneWidget, reason: x);
    }
    expect(find.text('Request to join my team'), findsNWidgets(2));
    expect(find.textContaining('7 members'), findsOneWidget);
    expect(find.textContaining('Mzt'), findsNothing);
    await tapText(t, 'Request to join my team');
    expect(opened, isEmpty, reason: 'the request is sent in the app (DC-328)');
    expect(api.teamRequestsSent.single, (hackathonId: 'h1', pickToken: 'tok-a1'));
    expect(find.text('Request sent. We will tell you when they reply.'), findsOneWidget);
  });

  testWidgets('M21 a refused or failed request says what happened, why and what to do, and sends nothing twice', (t) async {
    final cases = <(ItemSaveResult, String, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'You have 3 open requests. Wait for a reply or cancel one to send another.'), 'Not sent', 'You have 3 open requests. Wait for a reply or cancel one to send another. Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Not sent', 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'Not sent', 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, title, body) in cases) {
      await t.pumpWidget(const SizedBox());
      await start(t, 'Team', setup: (a) => a.toolResult = result);
      await tapText(t, 'Request to join my team');
      expect(find.text(title), findsWidgets, reason: body);
      expect(find.text(body), findsOneWidget, reason: body);
      expect(find.text('Request sent. We will tell you when they reply.'), findsNothing);
      expect(find.text('Request to join my team'), findsNWidgets(2), reason: 'both matches stay so the student can try again');
    }
  });

  testWidgets('M21 Change event asks for the other event', (t) async {
    await start(t, 'Team');
    expect(api.teamAsked, isNull);
    await tapText(t, 'Change event');
    expect(find.text('Sample Hackathon Two'), findsOneWidget);
    await tapText(t, 'Sample Hackathon Two');
    expect(api.teamAsked, 'h2');
  });

  testWidgets('M21 matching off opens the Zing profile; no match and nothing chosen have their own cards', (t) async {
    await start(t, 'Team', setup: (a) => a.teamData = const TeamData(webUrl: 'https://one.example.test/zing', event: TeamEvent(id: 'h1', title: 'Sample Hackathon One', startsOn: '2027-01-12', endsOn: '2027-01-14', online: true), others: [], off: true, total: 0, picks: []));
    seen(['MATCHING IS OFF', 'Team match is switched off', 'Turn it on in your zing profile and add your LinkedIn, GitHub and Discord. Nobody sees you while it is off.']);
    expect(find.textContaining('match this event'), findsNothing);
    await tapText(t, 'Open zing profile');
    expect(find.text('What lights you up?'), findsOneWidget);
  });

  testWidgets('M21 no match yet', (t) async {
    await start(t, 'Team', setup: (a) => a.teamData = const TeamData(webUrl: 'https://one.example.test/zing', event: TeamEvent(id: 'h1', title: 'Sample Hackathon One', startsOn: '2027-01-12', endsOn: '2027-01-12', online: false), others: [], off: false, total: 0, picks: []));
    seen(['NO MATCH YET', 'No one matches this event yet', 'We will tell you the moment someone does. Add skills to widen your matches.', 'Edit skills', '12 Jan 2027']);
    expect(find.textContaining('Online'), findsNothing);
  });

  testWidgets('M21 nothing chosen, then Find your zing returns to the picks', (t) async {
    await start(t, 'Team', setup: (a) => a.teamData = const TeamData(webUrl: 'https://one.example.test/zing', others: [], off: false, total: 0, picks: []));
    seen(['NO EVENT YET', 'Pick a hackathon first', 'Save one that excites you, then come back to meet your team.']);
    await tapText(t, 'Find your zing');
    expect(find.text('Aha picks').evaluate().isNotEmpty, isTrue);
    expect(find.text('Your interests'.toUpperCase()), findsOneWidget);
  });

  testWidgets('M21 shows the limit card when three requests are open, and could not load', (t) async {
    await start(t, 'Team', setup: (a) => a.connectData = const ConnectData(webUrl: 'https://one.example.test/zing', openRequests: 3, perDay: 5, expiryDays: 7, limitReached: true, openCount: 3, sent: [], received: [], connected: []));
    seen(['LIMIT REACHED', 'You have 3 open requests', 'Wait for a reply or cancel one to send another.', 'See my requests']);
  });

  testWidgets('M21 could not load, then Try again', (t) async {
    await start(t, 'Team', setup: (a) => a.teamError = const HomeUnavailable());
    seen(['COULD NOT LOAD', 'We could not load this', 'Try again']);
    api.teamError = null;
    await tapText(t, 'Try again');
    expect(find.text('Member A1'), findsOneWidget);
  });

  testWidgets('M22 Requests: sent, deciding, connected, no phone or email, fair use', (t) async {
    await start(t, 'Team');
    await tapText(t, 'See my requests');
    seen([
      'Requests', 'Requests and connections', 'They say yes or no. Only then do you see each other\'s LinkedIn, GitHub and Discord.', '1. YOU SENT A REQUEST', 'Request to Member B7', 'Sample Hackathon One', 'Waiting', 'Cancel request',
      '2. THEY DECIDE', 'Request to join a team', 'From a hidden member', 'Their role', 'Frontend and presenting', 'They bring', 'React, Figma', 'Took part in', '1 hackathon, Sep 2026', 'Accept', 'Not now', 'Block', 'Report this request',
      '3. AFTER THEY ACCEPT', 'Your connection', 'Both of you now see each other\'s name, college, LinkedIn, GitHub and Discord. Nothing else.', 'Aarav K. · Sample College of Technology', 'Connected', 'LinkedIn ↗', 'GitHub ↗', 'Discord: aarav_k', 'Remove connection',
      'No phone number or email', 'Connect on LinkedIn, GitHub or Discord. Phone numbers and emails are never shared.', 'Fair use, so nobody gets spammed', 'Proposed limits. The club team can change them in settings.',
      'Open requests you can have', '3 at a time', 'Requests you can send per day', 'An unanswered request', 'Expires after 7 days, with no reminder to them', 'After Not now', 'You cannot ask the same member again for this event', 'After a Block', 'They never see you, and you never see them', 'Reports', 'Reviewed by the club team; repeat offenders lose matching',
    ]);
    await tapText(t, 'LinkedIn ↗');
    await tapText(t, 'GitHub ↗');
    expect(opened.map((u) => u.toString()), ['https://linkedin.com/in/aarav', 'https://github.com/aarav'], reason: 'only the connection links open a browser (DC-333)');
  });

  testWidgets('M22 Accept, Not now and Cancel request act in the app and say it is done (DC-333)', (t) async {
    for (final (label, action, notice) in [
      ('Accept', 'accept', "Accepted. You now see each other's name, college and links."),
      ('Not now', 'decline', 'Declined.'),
      ('Cancel request', 'cancel', 'Request cancelled.'),
    ]) {
      await t.pumpWidget(const SizedBox());
      await start(t, 'Team');
      await tapText(t, 'See my requests');
      await tapText(t, label);
      expect(api.requestActions.single, (id: action == 'cancel' ? 's1' : 'r1', action: action), reason: label);
      expect(find.text(notice), findsOneWidget, reason: label);
    }
    expect(opened, isEmpty);
  });

  testWidgets('M22 Block and Remove connection ask a second time, naming what happens, and Go back sends nothing', (t) async {
    await start(t, 'Team');
    await tapText(t, 'See my requests');
    await tapText(t, 'Block');
    expect(find.text('Block this member? They never see you, and you never see them.'), findsOneWidget);
    expect(api.requestActions, isEmpty);
    await tapText(t, 'Go back');
    expect(api.requestActions, isEmpty);
    await tapText(t, 'Block');
    await tapText(t, 'Yes, block');
    expect(api.requestActions.single, (id: 'r1', action: 'block'));
    expect(find.text('Blocked. They never see you, and you never see them.'), findsOneWidget);
    await tapText(t, 'Remove connection');
    expect(find.text("Remove this connection? You will no longer see each other's links."), findsOneWidget);
    await tapText(t, 'Yes, remove connection');
    expect(api.requestActions.last, (id: 'c1', action: 'remove'));
    expect(find.text('Connection removed.'), findsOneWidget);
  });

  testWidgets('M22 Report this request: choose a reason, Report and block, and the private-report line', (t) async {
    await start(t, 'Team');
    await tapText(t, 'See my requests');
    await tapText(t, 'Report this request');
    expect(find.text('What went wrong?'), findsOneWidget);
    for (final x in ['Asked for a phone number or photo', 'Pressure or harassment', 'Spam or off-topic message', 'Rude or unsafe behaviour', 'Something else']) {
      expect(find.text(x), findsOneWidget, reason: x);
    }
    await tapText(t, 'Report and block');
    expect(find.text('Choose what went wrong. Nothing was changed.'), findsOneWidget, reason: 'a reason is needed first');
    expect(api.reportsMade, isEmpty);
    await tapText(t, 'Pressure or harassment');
    await tapText(t, 'Report and block');
    expect(api.reportsMade.single, (id: 'r1', reason: 'HARASSMENT'));
    expect(find.text('Reported and blocked. Reports are private; the other person is not told who reported.'), findsOneWidget);
    expect(opened, isEmpty);
  });

  testWidgets('M22 every kind of failure says what happened, why and what to do, and keeps the card', (t) async {
    final cases = <(ItemSaveResult, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'This request is no longer open.'), 'This request is no longer open. Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, body) in cases) {
      await t.pumpWidget(const SizedBox());
      await start(t, 'Team', setup: (a) => a.toolResult = result);
      await tapText(t, 'See my requests');
      await tapText(t, 'Accept');
      expect(find.text('Not done'), findsWidgets, reason: body);
      expect(find.text(body), findsOneWidget, reason: body);
      expect(find.text('Accept'), findsOneWidget, reason: 'the request stays so the student can try again');
    }
  });

  testWidgets('M22 Back returns to Find your team; the pills go to their panes', (t) async {
    await start(t, 'Team');
    await tapText(t, 'See my requests');
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    expect(find.text('Your best matches'), findsOneWidget);
    await tapText(t, 'See my requests');
    await t.tap(find.byKey(const ValueKey('tab-Saved')));
    await t.pumpAndSettle();
    expect(find.text('Saved hackathons'), findsOneWidget);
  });

  testWidgets('M22 empty and limit states', (t) async {
    await start(t, 'Team', setup: (a) => a.connectData = const ConnectData(webUrl: 'https://one.example.test/zing', openRequests: 3, perDay: 5, expiryDays: 7, limitReached: false, openCount: 0, sent: [], received: [], connected: []));
    await tapText(t, 'See my requests');
    seen(['NOTHING YET', 'No requests yet', 'Meet your team from Find your team. Requests you send and receive show here.']);
    await t.tap(find.byKey(const ValueKey('tab-Team')));
    await t.pumpAndSettle();
    expect(find.text('Your best matches'), findsOneWidget);
  });

  testWidgets('M23 Saved and alerts: shortlist, followed interests and switches', (t) async {
    await start(t, 'Saved');
    seen([
      'We tell you about new ones that fit, never too often.', 'Saved hackathons', 'Your shortlist. We remind you before each deadline.', 'Sample Hackathon One', 'Online · 12 Jan 2027', 'Open', 'Sample Hackathon Four', 'Online · ended', 'Ended',
      'Interests you follow', 'Follow a theme or tech and every new matching hackathon is pushed to you.', 'THEMES', '✓ Social good', 'Health', 'TECH', '✓ AI and ML', 'Push alerts', 'You are in charge. Turn any of these off at any time.',
      'New hackathon that matches me', 'The moment one is approved', 'Deadline reminder for saved ones', '3 days and 1 day before', 'Intro requests and replies', 'From the team match', 'Weekly picks', 'One short digest on Sunday', 'Quiet hours', 'No pushes from 10 PM to 8 AM', 'Daily limit', 'At most 2 pushes a day, the rest wait for the digest',
    ]);
    expect(find.byType(OneSwitch), findsNWidgets(6));
    await t.ensureVisible(find.byType(OneSwitch).at(3));
    final before = t.widget<OneSwitch>(find.byType(OneSwitch).at(3)).value;
    await t.tap(find.byType(OneSwitch).at(3));
    await t.pumpAndSettle();
    expect(api.alertsSet.single, (key: 'alertWeekly', on: !before));
    expect(opened, isEmpty, reason: 'the switch is saved in the app (DC-329) and the chips follow in the app (DC-338)');
  });

  testWidgets('M23 a switch shows the saved value, and a failed change puts it back and says what to do', (t) async {
    await start(t, 'Saved');
    bool value(int i) => t.widget<OneSwitch>(find.byType(OneSwitch).at(i)).value;
    final first = value(1);
    await t.ensureVisible(find.byType(OneSwitch).at(1));
    await t.tap(find.byType(OneSwitch).at(1));
    await t.pumpAndSettle();
    expect(value(1), !first, reason: 'read again from the server');
    api.toolResult = const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    await t.tap(find.byType(OneSwitch).at(1));
    await t.pumpAndSettle();
    expect(value(1), !first, reason: 'unchanged after the failure');
    expect(find.text('Not changed'), findsWidgets);
    expect(find.text('We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'), findsOneWidget);
  });

  testWidgets('M23 tapping an interest follows or unfollows it in the app and shows it (DC-338)', (t) async {
    await start(t, 'Saved');
    await t.ensureVisible(find.text('Health'));
    await t.tap(find.text('Health'));
    await t.pumpAndSettle();
    expect(api.followed.single, (id: 'i2', on: true));
    expect(find.text('✓ Health'), findsOneWidget);
    await t.tap(find.text('✓ Social good'));
    await t.pumpAndSettle();
    expect(api.followed.last, (id: 'i1', on: false));
    expect(opened, isEmpty, reason: 'the website is not opened');
  });

  testWidgets('M23 a refused follow puts the chip back and says what to do', (t) async {
    final cases = <(ItemSaveResult, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'Pick interests from the lists.'), 'Pick interests from the lists. Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, body) in cases) {
      await t.pumpWidget(const SizedBox());
      await start(t, 'Saved', setup: (a) => a.toolResult = result);
      await t.ensureVisible(find.text('Health'));
      await t.tap(find.text('Health'));
      await t.pumpAndSettle();
      expect(find.text(body), findsOneWidget, reason: body);
      expect(find.text('Health'), findsOneWidget, reason: 'the chip is back to off');
      expect(find.text('✓ Health'), findsNothing);
    }
  });

  testWidgets('M23 nothing saved, and could not load', (t) async {
    await start(t, 'Saved', setup: (a) => a.savedData = const SavedData(webUrl: 'https://one.example.test/zing', saved: [], interests: [], alerts: {}));
    seen(['NOTHING SAVED', 'No bookmarks yet', 'Tap the bookmark on any hackathon to keep it here.', 'Find your zing']);
  });

  testWidgets('M23 could not load', (t) async {
    await start(t, 'Saved', setup: (a) => a.savedError = const HomeUnavailable());
    seen(['COULD NOT LOAD', 'We could not load this']);
  });

  testWidgets('M19 Zing profile: each section is closed with what is saved and what is missing (DC-376)', (t) async {
    await start(t, 'Profile');
    seen(['What lights you up?', 'Social good, Beginner-friendly', 'Skills and roles', 'React, research, prototyping · Backend, UI/UX, presenter', 'Travel', 'Chennai · Near my city', 'Online profiles', 'LinkedIn, GitHub and Discord', '3 missing', 'Your hackathon history', 'Privacy and consent', 'Both off', 'Off']);
    expect(find.text('Saved'), findsWidgets);
    expect(find.byType(TextField), findsNothing);
    expect(find.text('Edit profile'), findsNothing);
  });

  testWidgets('M19 opening a section shows its choices, fields and hints, one section at a time', (t) async {
    await start(t, 'Profile');
    await fold(t, 'interests');
    seen(['Pick what you would happily spend a weekend on. This is what finds your hackathons.', 'THEMES', '✓ Social good', 'Health', 'HOW YOU LIKE TO TAKE PART', '✓ Beginner-friendly']);
    await fold(t, 'skills');
    expect(find.text('Health'), findsNothing);
    seen(['Be specific. It helps us suggest people who fill the gaps in your team.', 'Skills you have', 'Tech you are comfortable with', 'Roles you want to play', 'Roles you want to learn', 'Shown on your match card. 8 to 800 characters.']);
    expect(typed('TypeScript, Python, Figma'), findsOneWidget);
    await fold(t, 'travel');
    seen(['Tell us how far you can go.', 'Your city', 'Travel flexibility', 'Remote only', '✓ Near my city', 'Anywhere in India']);
    await fold(t, 'online');
    expect(find.text('Shown to a member only after you accept their request.'), findsNWidgets(3));
    await fold(t, 'privacy');
    seen(['Both are off until you turn them on. You can change them at any time.', 'Use my answers to suggest hackathons and teammates', 'The AI sees your interests and skills, never your name, email or phone.', 'Let other members see my masked card in team match']);
  });

  testWidgets('M19 Open accomplishments opens the Accomplishments screen inside the app and Back returns (DC-339)', (t) async {
    await start(t, 'Profile');
    await t.ensureVisible(find.text('Open accomplishments'));
    await t.tap(find.text('Open accomplishments'));
    await t.pumpAndSettle();
    expect(opened, isEmpty, reason: 'the website is not opened');
    expect(find.byType(AccomplishmentsScreen), findsOneWidget);
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    expect(find.byType(AccomplishmentsScreen), findsNothing);
    expect(find.text('Open accomplishments'), findsOneWidget);
  });

  testWidgets('M19 each section saves only itself, from where you are, never on the website (DC-376)', (t) async {
    await start(t, 'Profile');
    final n = opened.length;
    await fold(t, 'travel');
    expect(find.text('Save travel'), findsNothing, reason: 'nothing changed yet');
    await t.enterText(typed('Chennai'), 'Madurai');
    await t.pumpAndSettle();
    await tapText(t, 'Anywhere in India');
    expect(find.text('Not saved'), findsOneWidget);
    await tapText(t, 'Save travel');
    final sent = api.zingSaved.single;
    expect([sent.city, sent.travel, sent.skills, sent.contribution], ['Madurai', 'ANYWHERE', 'React, research, prototyping', 'I can build the interface.']);
    expect(sent.interestIds.toSet(), {'i1', 'i9'});
    expect(find.text('Profile saved. Your picks refresh within a minute.'), findsOneWidget);
    expect(find.text('Not saved'), findsNothing);
    expect(opened.length, n);
  });

  testWidgets('M19 what is typed in a closed section is kept, marked Not saved, and not sent with another section', (t) async {
    await start(t, 'Profile');
    await fold(t, 'skills');
    await t.enterText(typed('React, research, prototyping'), 'Flutter');
    await t.pumpAndSettle();
    await fold(t, 'online');
    expect(find.text('Not saved'), findsOneWidget);
    await t.enterText(find.byType(TextField).first, 'https://linkedin.com/in/x');
    await t.pumpAndSettle();
    await tapText(t, 'Save online profiles');
    final sent = api.zingSaved.single;
    expect([sent.linkedin, sent.skills], ['https://linkedin.com/in/x', 'React, research, prototyping']);
    await fold(t, 'skills');
    expect(typed('Flutter'), findsOneWidget);
  });

  testWidgets('M19 a refused save shows the web message on its field, keeps what was typed, and says what to do', (t) async {
    await start(t, 'Profile', setup: (a) => a.toolResult = const ItemSaveResult(ok: false, failure: ItemFailure.fields, fields: {'linkedin': 'LinkedIn profile: use a link like https://linkedin.com/in/yourname'}));
    await fold(t, 'online');
    await t.enterText(find.byType(TextField).first, 'abc');
    await t.pumpAndSettle();
    await tapText(t, 'Save online profiles');
    expect(find.text('LinkedIn profile: use a link like https://linkedin.com/in/yourname'), findsOneWidget);
    expect(find.text('Some details need fixing. Check the fields marked in red, then save again. Nothing was changed.'), findsOneWidget);
    expect(typed('abc'), findsOneWidget, reason: 'typed text stays');
  });

  testWidgets('M19 every other kind of failure to save says what happened, why and what to do', (t) async {
    final cases = <(ItemSaveResult, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: 'Pick interests from the lists.'), 'Pick interests from the lists. Nothing was changed.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, body) in cases) {
      await t.pumpWidget(const SizedBox());
      await start(t, 'Profile', setup: (a) => a.toolResult = result);
      await fold(t, 'interests');
      await tapText(t, 'Health');
      await tapText(t, 'Save interests');
      expect(find.text(body), findsOneWidget, reason: body);
    }
  });

  testWidgets('UX-3 interests are ticked and saved right there, the rest of the profile is kept (DC-375)', (t) async {
    await start(t, 'Profile');
    await fold(t, 'interests');
    expect(find.text('Save interests'), findsNothing);
    await tapText(t, 'Health');
    await tapText(t, '✓ Social good');
    await tapText(t, 'Save interests');
    final sent = api.zingSaved.single;
    expect(sent.interestIds.toSet(), {'i2', 'i9'});
    expect([sent.skills, sent.city, sent.travel], ['React, research, prototyping', 'Chennai', 'NEAR']);
    expect(find.descendant(of: find.byType(SnackBar), matching: find.text('Interests saved. Your picks refresh within a minute.')), findsOneWidget);
  });

  testWidgets('UX-6 leaving with changes not saved asks first, on a tab, the bottom bar and Back (DC-376)', (t) async {
    await start(t, 'Profile');
    await fold(t, 'interests');
    await tapText(t, 'Health');
    for (final leave in <Future<void> Function()>[
      () => t.tap(find.byKey(const ValueKey('tab-Picks'))),
      () => t.tap(find.text('Events').last),
      () => t.binding.handlePopRoute(),
    ]) {
      await leave();
      await t.pumpAndSettle();
      expect(find.text('Leave without saving?'), findsOneWidget);
      await tapText(t, 'Stay');
      expect(find.text('Save interests'), findsOneWidget, reason: 'the change is still there');
    }
    await t.tap(find.byKey(const ValueKey('tab-Picks')));
    await t.pumpAndSettle();
    await tapText(t, 'Leave without saving');
    expect(find.text('Save interests'), findsNothing);
    expect(api.zingSaved, isEmpty);
    await t.tap(find.byKey(const ValueKey('tab-Profile')));
    await t.pumpAndSettle();
    await t.tap(find.byKey(const ValueKey('tab-Picks')));
    await t.pumpAndSettle();
    expect(find.text('Leave without saving?'), findsNothing);
  });

  testWidgets('M19 the two privacy switches save in the app and the screen shows the saved value (DC-331)', (t) async {
    await start(t, 'Profile');
    await fold(t, 'privacy');
    final n = opened.length;
    bool value(int i) => t.widget<OneSwitch>(find.byType(OneSwitch).at(i)).value;
    expect(find.byType(OneSwitch), findsNWidgets(2));
    await t.ensureVisible(find.byType(OneSwitch).at(0));
    await t.tap(find.byType(OneSwitch).at(0));
    await t.pumpAndSettle();
    expect(api.consentSet.single, (useAnswers: !false, showCard: null));
    expect(value(0), true);
    await t.ensureVisible(find.byType(OneSwitch).at(1));
    await t.tap(find.byType(OneSwitch).at(1));
    await t.pumpAndSettle();
    expect(api.consentSet.last, (useAnswers: null, showCard: true));
    expect(value(1), true);
    expect(opened.length, n, reason: 'the website is not opened');
  });

  testWidgets('M19 a refused switch goes back and says what to do, in the web words', (t) async {
    await start(t, 'Profile', setup: (a) => a.toolResult = const ItemSaveResult(ok: false, failure: ItemFailure.fields, fields: {'linkedin': 'Add your LinkedIn, GitHub and Discord to turn on matching.'}));
    await fold(t, 'privacy');
    await t.ensureVisible(find.byType(OneSwitch).at(0));
    await t.tap(find.byType(OneSwitch).at(0));
    await t.pumpAndSettle();
    expect(t.widget<OneSwitch>(find.byType(OneSwitch).at(0)).value, false);
    expect(find.text('Not changed'), findsWidgets);
    expect(find.text('Add your LinkedIn, GitHub and Discord to turn on matching. Nothing was changed.'), findsOneWidget);
  });

  testWidgets('M19 every other kind of failure says what happened, why and what to do', (t) async {
    final cases = <(ItemSaveResult, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, body) in cases) {
      await t.pumpWidget(const SizedBox());
      await start(t, 'Profile', setup: (a) => a.toolResult = result);
    await fold(t, 'privacy');
      await t.ensureVisible(find.byType(OneSwitch).at(1));
      await t.tap(find.byType(OneSwitch).at(1));
      await t.pumpAndSettle();
      expect(find.text(body), findsOneWidget, reason: body);
      expect(t.widget<OneSwitch>(find.byType(OneSwitch).at(1)).value, false);
    }
  });

  testWidgets('M19 shows saved profile links and consent already on', (t) async {
    await start(t, 'Profile', setup: (a) => a.zingData = const ZingProfileData(
          webUrl: 'https://one.example.test/zing', interests: [], skills: '', tech: '', rolesHave: '', rolesLearn: '', contribution: '', city: '', travelOptions: [(key: 'REMOTE', label: 'Remote only')],
          linkedin: 'https://linkedin.com/in/x', github: 'https://github.com/x', discord: 'sample_x', useAnswers: true, showCard: true,
        ));
    await fold(t, 'online');
    seen(['https://linkedin.com/in/x', 'https://github.com/x', 'sample_x']);
  });

  testWidgets('M19 could not load', (t) async {
    await start(t, 'Profile', setup: (a) => a.zingError = const HomeUnavailable());
    seen(['COULD NOT LOAD', 'We could not load this']);
  });
}
