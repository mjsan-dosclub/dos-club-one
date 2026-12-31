import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/unsaved.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/about_controller.dart';
import '../skills/about_models.dart';
import '../skills/tools_models.dart' show ItemFailure;
import 'loading_screen.dart';

/// Headline and summary, edited on the phone (DC-320, OQ-333). No board draws it: fields, limits and wording are the web's "Headline & summary", in the app's field style.
class AboutScreen extends ConsumerStatefulWidget {
  const AboutScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  ConsumerState<AboutScreen> createState() => _AboutScreenState();
}

class _AboutScreenState extends ConsumerState<AboutScreen> {
  final _headline = TextEditingController(), _summary = TextEditingController();
  bool _ready = false, _saving = false;
  String? _notice, _message;
  Map<String, String> _errors = {};
  ItemFailure _failure = ItemFailure.none;

  String _was = ''; // the form as it is saved
  String _now() => [_headline.text, _summary.text].join('\u0001');

  @override
  void dispose() {
    _headline.dispose();
    _summary.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _errors = {};
      _message = null;
      _failure = ItemFailure.none;
      _notice = null;
    });
    final r = await ref.read(aboutProvider.notifier).save(AboutInput(headline: _headline.text.trim(), summary: _summary.text.trim()));
    if (!mounted) return;
    setState(() {
      _saving = false;
      if (r.ok) {
        _failure = ItemFailure.none;
        _notice = 'Saved. Your headline and summary are on your profile.';
        _was = _now();
      } else {
        _errors = r.fields;
        _message = r.message;
        _failure = r.failure == ItemFailure.none ? ItemFailure.unreachable : r.failure;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final data = ref.watch(aboutProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(aboutProvider.notifier).refresh) : const LoadingScreen();
    } else {
      if (!_ready) {
        _ready = true;
        _headline.text = d.headline ?? '';
        _summary.text = d.summary ?? '';
        _was = _now();
      }
      body = RefreshIndicator(
        onRefresh: ref.read(aboutProvider.notifier).refresh,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Headline & summary', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            Padding(padding: const EdgeInsets.only(top: 4), child: Text('Your one-line pitch and summary', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
            const SizedBox(height: pageGap),
            if (_notice != null) SavedNotice(_notice!),
            OneCard(
              padding: 18,
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                ListenableBuilder(
                  listenable: _headline,
                  builder: (_, _) => Padding(
                    padding: const EdgeInsets.only(bottom: 16),
                    child: OneField(
                      label: 'Resume headline',
                      hint: '${_headline.text.length}/${d.maxHeadline} · e.g. "Final-year CSE student skilled in Python, cloud and DevOps"',
                      error: _errors['headline'],
                      child: OneInput(controller: _headline, maxLength: d.maxHeadline, invalid: _errors.containsKey('headline'), semanticsLabel: 'Resume headline'),
                    ),
                  ),
                ),
                ListenableBuilder(
                  listenable: _summary,
                  builder: (_, _) => Padding(
                    padding: const EdgeInsets.only(bottom: 16),
                    child: OneField(
                      label: 'Profile summary',
                      hint: "${_summary.text.length}/${d.maxSummary} · Who you are, what you're good at, what you're looking for. 150+ characters",
                      error: _errors['summary'],
                      child: OneInput(controller: _summary, lines: 8, maxLength: d.maxSummary, invalid: _errors.containsKey('summary'), semanticsLabel: 'Profile summary'),
                    ),
                  ),
                ),
              ]),
            ),
          ]),
        ),
      );
    }
    final banner = failureBanner(_failure, message: _message, what: 'Not saved', done: 'saved');
    return LeaveGuard(
      watch: [_headline, _summary],
      dirty: () => _ready && _now() != _was,
      onLeave: widget.onBack,
      builder: (context, back) => Scaffold(backgroundColor: c.bg, body: SafeArea(child: Column(children: [
        OneTopBar(title: 'Headline & summary', onBack: back),
        Expanded(child: body),
        if (d != null) SaveBar(children: [if (banner != null) ...[banner, const SizedBox(height: 12)], OneButton(_saving ? 'Saving' : 'Save headline & summary', kind: OneButtonKind.primary, onPressed: _saving ? null : _save)]),
      ]))),
    );
  }
}
