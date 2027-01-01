import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../auth/auth_controller.dart';
import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/report_picker.dart';
import '../core/unsaved.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/skills_models.dart';
import '../skills/tools_models.dart' show ItemFailure, ItemSaveResult;
import '../skills/week_report_models.dart';

/// Send a weekly internship report from the phone (DC-327). The labels, the file rules and the "after the due date" note are the website's; the rest is in the app's style (OQ-340).
class WeekReportScreen extends ConsumerStatefulWidget {
  const WeekReportScreen({super.key, required this.program, required this.week, required this.onBack});
  final InternshipItem program;
  final WeekReport week;
  final VoidCallback onBack;
  @override
  ConsumerState<WeekReportScreen> createState() => _WeekReportScreenState();
}

class _WeekReportScreenState extends ConsumerState<WeekReportScreen> {
  final _note = TextEditingController();
  PickedReport? _file;
  bool _sending = false, _sent = false;
  String? _notice, _message, _fileProblem;
  ItemFailure _failure = ItemFailure.none;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  String _size(int b) => b >= 1024 * 1024 ? '${(b / 1024 / 1024).toStringAsFixed(1)} MB' : '${(b / 1024).ceil()} KB';

  Future<void> _choose() async {
    final f = await ref.read(reportPickerProvider)();
    if (f == null || !mounted) return;
    final ext = f.name.contains('.') ? f.name.split('.').last.toLowerCase() : '';
    setState(() {
      _failure = ItemFailure.none;
      _message = null;
      if (!reportExtensions.contains(ext)) {
        _file = null;
        _fileProblem = '"${f.name}" is not a type we accept. Choose a PDF, Word, Excel, PowerPoint, CSV, TXT, RTF or OpenDocument file. No ZIP or compressed files.';
      } else if (f.size > reportMaxBytes) {
        _file = null;
        _fileProblem = 'Report must be 4 MB or smaller. "${f.name}" is ${_size(f.size)}. Choose a smaller file.';
      } else {
        _file = f;
        _fileProblem = null;
      }
    });
  }

  Future<void> _send() async {
    final f = _file;
    if (f == null) {
      setState(() => _fileProblem = 'Choose a file to upload');
      return;
    }
    setState(() {
      _sending = true;
      _message = null;
      _failure = ItemFailure.none;
      _notice = null;
    });
    final token = await ref.read(sessionStoreProvider).read();
    ReportSent? r;
    if (token != null) {
      try {
        r = await ref.read(apiProvider).sendReport(token, assignmentId: widget.program.id, weekNo: widget.week.weekNo, note: _note.text.trim(), fileName: f.name, bytes: await f.read());
      } on Object {
        r = const ReportSent(ItemSaveResult(ok: false, failure: ItemFailure.unreachable));
      }
    }
    if (!mounted) return;
    final res = r?.result;
    if (res != null && res.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    setState(() {
      _sending = false;
      if (res != null && res.ok) {
        _sent = true;
        _notice = 'Week ${widget.week.weekNo} report submitted${r!.late ? ' (after the due date)' : ''}';
      } else {
        _message = res?.message;
        _failure = res == null ? ItemFailure.session : (res.failure == ItemFailure.none ? ItemFailure.unreachable : res.failure);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final w = widget.week;
    final banner = failureBanner(_failure, message: _message, what: 'Not sent', done: 'sent');
    return LeaveGuard(
      watch: [_note],
      dirty: () => !_sent && (_file != null || _note.text.trim().isNotEmpty),
      onLeave: widget.onBack,
      builder: (context, back) => Scaffold(
      backgroundColor: c.bg,
      body: SafeArea(
        child: Column(children: [
          OneTopBar(title: 'Week ${w.weekNo} report', onBack: back),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(pagePadding),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Week ${w.weekNo} report', style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
                Padding(padding: const EdgeInsets.only(top: 4), child: Text('PDF, Word, Excel, PowerPoint, CSV, TXT, RTF or OpenDocument · up to 4 MB · no ZIP or compressed files.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
                const SizedBox(height: pageGap),
                if (_notice != null) SavedNotice(_notice!),
                if (w.state == 'revision' && (w.feedback ?? '').isNotEmpty && !_sent) ...[InfoBanner(title: 'Needs revision', body: w.feedback!), const SizedBox(height: pageGap)],
                OneCard(
                  padding: 18,
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    OneField(
                      label: 'Report file',
                      required: true,
                      error: _fileProblem,
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        if (_file != null) Padding(padding: const EdgeInsets.only(bottom: 10), child: Text('${_file!.name} · ${_size(_file!.size)}', style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600))),
                        OneButton(_file == null ? 'Choose file' : 'Choose a different file', onPressed: _sending || _sent ? null : _choose),
                      ]),
                    ),
                    const SizedBox(height: 4),
                    OneField(label: 'Note for your coordinator', hint: 'optional', child: OneInput(controller: _note, maxLength: 1000, lines: 3, semanticsLabel: 'Note for your coordinator')),
                    const SizedBox(height: 16),
                    if (_sent) ...[const SizedBox(height: 10), OneButton('Back to Internships', onPressed: widget.onBack)],
                  ]),
                ),
              ]),
            ),
          ),
          SaveBar(children: [if (banner != null) ...[banner, const SizedBox(height: 12)], OneButton(_sending ? 'Uploading…' : 'Submit report', kind: OneButtonKind.primary, onPressed: _sending || _sent ? null : _send)]),
        ]),
      ),
      ),
    );
  }
}
