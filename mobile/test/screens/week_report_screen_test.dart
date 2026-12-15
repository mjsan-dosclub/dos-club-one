import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/report_picker.dart';
import 'package:one/core/theme.dart';
import 'package:one/screens/week_report_screen.dart';
import 'package:one/skills/skills_models.dart';
import 'package:one/skills/tools_models.dart';
import 'package:one/skills/week_report_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Sending a weekly internship report from the phone (DC-327): the file rules, the answers, and what the student is told when something goes wrong.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  late FakeApi api;
  PickedReport? chosen;
  var picks = 0;
  setUp(() {
    api = FakeApi();
    chosen = null;
    picks = 0;
  });

  PickedReport file(String name, {int size = 2048}) => PickedReport(name: name, size: size, read: () async => Uint8List(size));
  const program = InternshipItem(id: 'a1b2c3d4-0000-4000-8000-000000000001', title: 'Data Analyst Intern', company: 'Sample Company', mentor: null, week: 6, weeks: 12, startDate: '2026-11-06', reports: []);

  Future<void> open(WidgetTester t, {WeekReport? week}) async {
    t.view.physicalSize = const Size(390 * 3, 9000);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    await t.pumpWidget(ProviderScope(
      overrides: [
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'),
        reportPickerProvider.overrideWithValue(() async {
          picks++;
          return chosen;
        }),
      ],
      child: MaterialApp(theme: oneTheme(Brightness.light), home: WeekReportScreen(program: program, week: week ?? const WeekReport(weekNo: 6, state: 'upcoming', due: '2026-12-11', feedback: null), onBack: () {})),
    ));
    await t.pumpAndSettle();
  }

  Future<void> tapText(WidgetTester t, String text) async {
    await t.ensureVisible(find.text(text).first);
    await t.tap(find.text(text).first);
    await t.pumpAndSettle();
  }

  testWidgets('shows the web labels and the file rules', (t) async {
    await open(t);
    expect(find.text('Week 6 report'), findsWidgets);
    expect(find.text('PDF, Word, Excel, PowerPoint, CSV, TXT, RTF or OpenDocument · up to 4 MB · no ZIP or compressed files.'), findsOneWidget);
    expect(find.textContaining('Report file', findRichText: true), findsOneWidget);
    expect(find.textContaining('Note for your coordinator', findRichText: true), findsWidgets);
    expect(find.text('Choose file'), findsOneWidget);
    expect(find.text('Submit report'), findsOneWidget);
  });

  testWidgets('a chosen file shows its name and size, and Submit sends it with the note', (t) async {
    chosen = file('week6.pdf', size: 3 * 1024);
    await open(t);
    await tapText(t, 'Choose file');
    expect(find.text('week6.pdf · 3 KB'), findsOneWidget);
    expect(find.text('Choose a different file'), findsOneWidget);
    await t.enterText(find.byType(TextField), 'Finished the dashboard');
    await tapText(t, 'Submit report');
    expect(api.reportsSent.single, (assignmentId: program.id, weekNo: 6, note: 'Finished the dashboard', fileName: 'week6.pdf', size: 3 * 1024));
    expect(find.text('Week 6 report submitted'), findsOneWidget);
    expect(find.text('Back to Internships'), findsOneWidget);
  });

  testWidgets('a report after the due date says so', (t) async {
    api.reportAnswer = const ReportSent(ItemSaveResult(ok: true), late: true);
    chosen = file('w6.docx');
    await open(t);
    await tapText(t, 'Choose file');
    await tapText(t, 'Submit report');
    expect(find.text('Week 6 report submitted (after the due date)'), findsOneWidget);
  });

  testWidgets('Submit without a file asks for one and sends nothing', (t) async {
    await open(t);
    await tapText(t, 'Submit report');
    expect(find.text('Choose a file to upload'), findsOneWidget);
    expect(api.reportsSent, isEmpty);
  });

  testWidgets('closing the chooser changes nothing', (t) async {
    await open(t);
    await tapText(t, 'Choose file');
    expect(picks, 1);
    expect(find.text('Choose file'), findsOneWidget);
  });

  testWidgets('a ZIP, an unknown type and a file over 4 MB are refused before sending, with what to do', (t) async {
    await open(t);
    chosen = file('work.zip');
    await tapText(t, 'Choose file');
    expect(find.textContaining('"work.zip" is not a type we accept. Choose a PDF, Word'), findsOneWidget);
    chosen = file('noextension');
    await tapText(t, 'Choose file');
    expect(find.textContaining('"noextension" is not a type we accept'), findsOneWidget);
    chosen = file('big.pdf', size: 5 * 1024 * 1024);
    await tapText(t, 'Choose file');
    expect(find.text('Report must be 4 MB or smaller. "big.pdf" is 5.0 MB. Choose a smaller file.'), findsOneWidget);
    await tapText(t, 'Submit report');
    expect(api.reportsSent, isEmpty);
  });

  testWidgets('a week that needs revision shows the coordinator feedback', (t) async {
    await open(t, week: const WeekReport(weekNo: 3, state: 'revision', due: '2026-11-20', feedback: 'Add your results'));
    expect(find.text('Needs revision'), findsOneWidget);
    expect(find.text('Add your results'), findsOneWidget);
  });

  testWidgets('every kind of failure says what happened, why and what to do, and keeps the file and the note', (t) async {
    final cases = <(ItemSaveResult, String, String)>[
      (const ItemSaveResult(ok: false, failure: ItemFailure.refused, message: "Week 6 hasn't started yet."), 'Not sent', "Week 6 hasn't started yet. Nothing was changed."),
      (const ItemSaveResult(ok: false, failure: ItemFailure.session), 'Your session ended', 'Nothing was sent. Sign in again, then try once more.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.server), 'Not sent', 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      (const ItemSaveResult(ok: false, failure: ItemFailure.unreachable), 'Not sent', 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    ];
    for (final (result, title, body) in cases) {
      api = FakeApi()..reportAnswer = ReportSent(result);
      chosen = file('w6.pdf');
      await t.pumpWidget(const SizedBox());
      await open(t);
      await tapText(t, 'Choose file');
      await t.enterText(find.byType(TextField), 'My note');
      await tapText(t, 'Submit report');
      expect(find.text(title), findsWidgets, reason: body);
      expect(find.text(body), findsOneWidget, reason: body);
      expect(find.text('w6.pdf · 2 KB'), findsOneWidget, reason: 'the file stays after a failure');
      expect(t.widget<TextField>(find.byType(TextField)).controller!.text, 'My note');
    }
  });
}
