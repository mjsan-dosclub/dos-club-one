import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/core/links.dart';
import 'package:one/core/tokens.dart';
import 'package:one/skills/skills_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Boards M14 to M17 (Skills), DC-300. Read only; Edit, Add and Upload open the website.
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
    await t.tap(find.text('Skills').last);
    await t.pumpAndSettle();
  }

  Future<void> pane(WidgetTester t, String name) async {
    await t.ensureVisible(find.text(name));
    await t.pumpAndSettle();
    await t.tap(find.text(name));
    await t.pumpAndSettle();
  }

  SkillsData copy(SkillsData d, {SkillTarget? target, bool noTarget = false, int? newRoles, List<Suggestion>? suggested, List<InternshipItem>? internships, List<PlanSession>? sessions, List<GapLine>? gaps}) => SkillsData(
        webUrl: d.webUrl, newRoles: newRoles ?? d.newRoles, suggested: suggested ?? d.suggested, target: noTarget ? null : (target ?? d.target), mySkills: d.mySkills, completeness: d.completeness, sections: d.sections,
        gaps: gaps ?? d.gaps, levels: d.levels, roadmap: d.roadmap, sessions: sessions ?? d.sessions, internships: internships ?? d.internships);

  testWidgets('M14 My record shows readiness, suggestions, skills and profile completeness', (t) async {
    await start(t);
    for (final text in [
      'Skills', 'Your skills, mapped to real roles. Keep them current to see your readiness.', 'My record', 'My profile', 'Career plan', 'Internships', 'NEW THIS WEEK', '3 new roles were added. Check how your skills match.',
      'READINESS FOR YOUR TARGET ROLE', 'Data Analyst', '62%', '7 of 12 required skills at the level needed. 5 gaps.', 'Open career plan', 'Suggested for you', 'Because you added a project or internship, or attended a session',
      'SQL', 'Your project "Sales dashboard" maps to this skill', 'Git and GitHub', 'Your skills', 'Python', 'Intermediate', 'Excel', 'Beginner', 'Not added', 'PROFILE', '70% complete', 'Add certifications and tools to reach 100%.',
    ]) {
      expect(find.text(text), findsWidgets, reason: text);
    }
    expect(find.text('Add to my skills'), findsNWidgets(2));
    expect(t.widget<Text>(find.text('Your skills, mapped to real roles. Keep them current to see your readiness.')).style!.fontSize, 13.5);
  });

  testWidgets('Add to my skills opens Skills with levels in the app (DC-326); Open career plan switches pane', (t) async {
    await start(t);
    await t.tap(find.text('Add to my skills').first);
    await t.pumpAndSettle();
    expect(opened, isEmpty);
    expect(find.text('Choose the level you have today'), findsOneWidget);
    t.state<NavigatorState>(find.byType(Navigator).first).pop();
    await t.pumpAndSettle();
    await t.tap(find.text('Open career plan'));
    await t.pumpAndSettle();
    expect(find.text('Pick a target role. We show what to learn next.'), findsOneWidget);
  });

  testWidgets('M14 with no target role and nothing new', (t) async {
    await start(t, setup: (a) => a.skillsData = copy(a.skillsData!, noTarget: true, newRoles: 0, suggested: []));
    expect(find.text('No target role yet. Pick one and we show what to learn next.'), findsOneWidget);
    expect(find.text('Choose a target role'), findsOneWidget);
    expect(find.text('NEW THIS WEEK'), findsNothing);
    expect(find.text('Nothing new right now. Add a project or an internship and suggestions appear here.'), findsOneWidget);
  });

  testWidgets('M15 My profile rows with their status pills and links', (t) async {
    await start(t);
    await pane(t, 'My profile');
    for (final text in ['Everything here feeds your readiness and the roles we suggest.', 'Personal details', 'Name, contact, location', 'Complete', '9 added', '2 added', 'None yet', 'Missing', 'Add project', 'Upload', 'COMPLETENESS', '70%', 'Every new project or internship you add triggers fresh skill suggestions.']) {
      expect(find.text(text), findsWidgets, reason: text);
    }
    await t.tap(find.text('Upload'));
    await t.pump();
    expect(opened.single.toString(), 'https://one.example.test/student/profile');
  });

  testWidgets('M16 Career plan: target, gaps, roadmap and sessions that open the session', (t) async {
    await start(t);
    await pane(t, 'Career plan');
    for (final text in ['TARGET ROLE', 'Data Analyst', 'Change ▾', 'Skill gaps', 'Needed: Intermediate · You: None', 'Needed: Advanced · You: Beginner', 'Update', 'Roadmap', 'Learn spreadsheets', 'Learn SQL basics', 'Recommended sessions', 'EP 24 · Data in the open', 'EP 26 · SQL for everyone']) {
      expect(find.text(text, findRichText: true), findsWidgets, reason: text);
    }
    expect(find.textContaining('62% ready. 5 skills to close.', findRichText: true), findsOneWidget);
    await t.tap(find.text('EP 24 · Data in the open'));
    await t.pumpAndSettle();
    expect(find.text('Event'), findsWidgets);
  });

  testWidgets('M16 Update on a gap and the target role card open screens in the app, not the website (DC-325)', (t) async {
    await start(t);
    await pane(t, 'Career plan');
    await t.tap(find.text('Update').first);
    await t.pumpAndSettle();
    expect(find.text('The role needs Intermediate. Choose the level you have today.'), findsOneWidget);
    expect(find.text('Save level'), findsOneWidget);
    expect(opened, isEmpty);
    t.state<NavigatorState>(find.byType(Navigator).first).pop();
    await t.pumpAndSettle();
    await t.tap(find.text('Change ▾'));
    await t.pumpAndSettle();
    expect(find.text("The job you're aiming for"), findsOneWidget);
    expect(find.text('Save role'), findsOneWidget);
    expect(opened, isEmpty);
  });

  testWidgets('M16 with no target role and no gaps', (t) async {
    await start(t, setup: (a) => a.skillsData = copy(a.skillsData!, noTarget: true, gaps: [], sessions: []));
    await pane(t, 'Career plan');
    expect(find.text('No target role yet'), findsOneWidget);
    expect(find.text('Choose ▾'), findsOneWidget);
    expect(find.text('Choose a target role to see which skills to close.'), findsOneWidget);
    expect(find.text('No upcoming sessions yet.'), findsOneWidget);
  });

  testWidgets('M17 Internships: assignment, weekly reports, Submit opens the report screen', (t) async {
    await start(t);
    await pane(t, 'Internships');
    for (final text in ['Your internship program with DOS Club.', 'CURRENT ASSIGNMENT', 'Data Analyst Intern · Sample Company', 'Week 6 of 12 · Mentor: Sample Mentor', 'Weekly reports', 'Week 6', 'Due Friday', 'Week 5', 'Submitted', 'Week 4', 'Reviewed', 'Coordinator feedback: Good work', 'Submit week 6 report', 'When you finish', 'A completed internship adds to your profile and suggests the skills it used.']) {
      expect(find.text(text), findsWidgets, reason: text);
    }
    await t.tap(find.text('Submit week 6 report'));
    await t.pumpAndSettle();
    expect(opened, isEmpty, reason: 'the report is sent in the app (DC-327)');
    expect(find.text('Week 6 report'), findsWidgets);
    expect(find.text('Submit report'), findsOneWidget);
  });

  testWidgets('M17 with no internship assigned', (t) async {
    await start(t, setup: (a) => a.skillsData = copy(a.skillsData!, internships: []));
    await pane(t, 'Internships');
    expect(find.text('No internship assigned yet'), findsOneWidget);
  });

  testWidgets('Skills not open to the account says so', (t) async {
    await start(t, setup: (a) => a.skillsData = null);
    expect(find.text('Skills opens once you finish your registration.'), findsOneWidget);
    await t.tap(find.text('Finish registration'));
    await t.pumpAndSettle();
    expect(find.text('Tell us about yourself'), findsOneWidget); // M03 opens on top of Skills
  });

  testWidgets('a load error shows the offline card', (t) async {
    await start(t, setup: (a) => a.skillsError = const HomeUnavailable());
    expect(find.text('Try again'), findsOneWidget);
  });

  testWidgets('dark mode uses the dark tokens', (t) async {
    await start(t, mode: ThemeMode.dark);
    expect(t.widget<Text>(find.text('Your skills, mapped to real roles. Keep them current to see your readiness.')).style!.color, OneColors.dark.muted);
  });
}
