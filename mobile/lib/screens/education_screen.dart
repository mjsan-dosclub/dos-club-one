import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/education_controller.dart';
import '../skills/education_models.dart';
import '../skills/tools_models.dart' show ItemFailure, ItemSaveResult;
import 'loading_screen.dart';

/// Education, edited on the phone (DC-315, OQ-333). No board draws it: fields, limit and wording are the web's Education section, in the app's field style.
class EducationScreen extends ConsumerStatefulWidget {
  const EducationScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  ConsumerState<EducationScreen> createState() => _EducationScreenState();
}

class _EducationScreenState extends ConsumerState<EducationScreen> {
  final _school = TextEditingController(), _board = TextEditingController(), _course = TextEditingController(), _spec = TextEditingController(), _medium = TextEditingController();
  final _start = TextEditingController(), _end = TextEditingController(), _score = TextEditingController();
  bool _formOpen = false, _saving = false, _confirmDelete = false, _deleting = false, _ongoing = false;
  String? _editingId, _notice, _message;
  String _level = 'CLASS_10', _grading = 'PERCENTAGE';
  Map<String, String> _errors = {};
  ItemFailure _failure = ItemFailure.none;

  List<TextEditingController> get _all => [_school, _board, _course, _spec, _medium, _start, _end, _score];

  @override
  void dispose() {
    for (final x in _all) {
      x.dispose();
    }
    super.dispose();
  }

  void _open([EducationItem? e]) {
    setState(() {
      _formOpen = true;
      _editingId = e?.id;
      _level = e?.level ?? 'CLASS_10';
      _school.text = e?.institution ?? '';
      _board.text = e?.board ?? '';
      _course.text = e?.course ?? '';
      _spec.text = e?.specialization ?? '';
      _medium.text = e?.medium ?? '';
      _start.text = e?.startYear?.toString() ?? '';
      _end.text = e?.endYear?.toString() ?? '';
      _grading = e?.gradingSystem ?? 'PERCENTAGE';
      _score.text = e?.score == null ? '' : (e!.score! % 1 == 0 ? '${e.score!.toInt()}' : '${e.score}');
      _ongoing = e?.ongoing ?? false;
      _errors = {};
      _message = null;
      _failure = ItemFailure.none;
      _confirmDelete = false;
      _notice = null;
    });
  }

  void _close() => setState(() {
        _formOpen = false;
        _editingId = null;
        _confirmDelete = false;
      });

  void _finish(ItemSaveResult r, {required String done}) {
    if (!mounted) return;
    setState(() {
      _saving = false;
      if (r.ok) {
        _formOpen = false;
        _editingId = null;
        _confirmDelete = false;
        _failure = ItemFailure.none;
        _notice = done;
      } else {
        _errors = r.fields;
        _message = r.message;
        _failure = r.failure == ItemFailure.none ? ItemFailure.unreachable : r.failure;
      }
    });
  }

  Future<void> _save() async {
    final d = ref.read(educationProvider).value!;
    final name = '${d.levelLabel(_level)} at ${_school.text.trim()}';
    setState(() {
      _saving = true;
      _deleting = false;
      _errors = {};
      _message = null;
      _failure = ItemFailure.none;
    });
    final input = EducationInput(level: _level, institution: _school.text.trim(), board: _board.text.trim(), course: _course.text.trim(), specialization: _spec.text.trim(), medium: _medium.text.trim(), startYear: _start.text.trim(), endYear: _end.text.trim(), ongoing: _ongoing, gradingSystem: _grading, score: _score.text.trim());
    final r = await ref.read(educationProvider.notifier).save(id: _editingId, input: input);
    _finish(r, done: _editingId == null ? 'Added. $name is on your profile.' : 'Saved. Your changes to $name are on your profile.');
  }

  Future<void> _delete() async {
    final d = ref.read(educationProvider).value!;
    final name = '${d.levelLabel(_level)} at ${_school.text.trim()}';
    setState(() {
      _saving = true;
      _deleting = true;
      _message = null;
      _failure = ItemFailure.none;
    });
    _finish(await ref.read(educationProvider.notifier).delete(_editingId!), done: 'Deleted. $name is removed from your profile.');
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final data = ref.watch(educationProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(educationProvider.notifier).refresh) : const LoadingScreen();
    } else {
      body = RefreshIndicator(
        onRefresh: ref.read(educationProvider.notifier).refresh,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Education', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            Padding(padding: const EdgeInsets.only(top: 4), child: Text('Class 10, Class 12, degree', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
            const SizedBox(height: pageGap),
            if (_formOpen) _form(c, d) else ...[
              if (_notice != null) ...[InfoBanner(title: 'Done', body: _notice!), const SizedBox(height: pageGap)],
              OneCard(
                child: d.items.isEmpty
                    ? Text('Add your Class 10, Class 12 (or Diploma) and your degree, as job portals ask for all three.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))
                    : Column(children: [
                        for (var i = 0; i < d.items.length; i++)
                          GestureDetector(
                            behavior: HitTestBehavior.opaque,
                            onTap: () => _open(d.items[i]),
                            child: Container(
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              width: double.infinity,
                              decoration: BoxDecoration(border: i == d.items.length - 1 ? null : Border(bottom: BorderSide(color: c.border))),
                              child: Row(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                                Expanded(
                                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                    Text(d.line1(d.items[i]), style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600)),
                                    if (d.line2(d.items[i]).isNotEmpty) Text(d.line2(d.items[i]), style: TextStyle(fontSize: 12.5, color: c.muted)),
                                  ]),
                                ),
                                Text('Edit', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.blue)),
                              ]),
                            ),
                          ),
                      ]),
              ),
              const SizedBox(height: pageGap),
              if (d.items.length >= d.max) Text('You can add up to ${d.max} here. Remove one first.', style: TextStyle(fontSize: 12.5, color: c.muted)) else OneButton('Add education', kind: OneButtonKind.primary, onPressed: _open),
            ],
          ]),
        ),
      );
    }
    return Scaffold(backgroundColor: c.bg, body: SafeArea(child: Column(children: [OneTopBar(title: 'Education', onBack: widget.onBack), Expanded(child: body)])));
  }

  Widget _text(String label, TextEditingController ctl, String key, {bool required = false, String? hint, TextInputType? type, bool digits = false, int? max}) => Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: OneField(label: label, required: required, error: _errors[key], child: OneInput(controller: ctl, invalid: _errors.containsKey(key), placeholder: hint, keyboardType: type, digitsOnly: digits, maxLength: max, semanticsLabel: label)),
      );

  Widget _form(OneColors c, EducationData d) {
    final banner = failureBanner(_failure, message: _message, what: _deleting ? 'Not deleted' : 'Not saved', done: _deleting ? 'deleted' : 'saved');
    return OneCard(
      padding: 18,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        MonoLabel(_editingId == null ? 'Add education' : 'Edit education'),
        const SizedBox(height: 12),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: OneField(label: 'Level', required: true, error: _errors['level'], child: OneSelect<String>(value: _level, options: [for (final t in d.levels) t.value], labelOf: d.levelLabel, onChanged: (v) => setState(() => _level = v)))),
        _text('School / college', _school, 'institution', required: true),
        _text('Board / university', _board, 'board', hint: 'e.g. CBSE, State Board, Anna University'),
        _text('Course / degree', _course, 'course', hint: 'e.g. B.E.'),
        _text('Specialisation', _spec, 'specialization', hint: 'e.g. Computer Science'),
        _text('Medium of instruction', _medium, 'medium', hint: 'e.g. English, Tamil'),
        _text('Start year', _start, 'startYear', type: TextInputType.number, digits: true, max: 4),
        _text('End / passing year', _end, 'endYear', type: TextInputType.number, digits: true, max: 4),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: OneField(label: 'Grading system', required: true, error: _errors['gradingSystem'], child: OneSelect<String>(value: _grading, options: [for (final t in d.gradings) t.value], labelOf: d.gradingLabel, onChanged: (v) => setState(() => _grading = v)))),
        _text('Score', _score, 'score', hint: '% or CGPA as per grading system', type: const TextInputType.numberWithOptions(decimal: true), max: 6),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: OneCheck(value: _ongoing, onChanged: (v) => setState(() => _ongoing = v), label: 'Currently studying')),
        OneButton(_saving && !_deleting ? 'Saving' : 'Save', kind: OneButtonKind.primary, onPressed: _saving ? null : _save),
        const SizedBox(height: 10),
        OneButton('Cancel', onPressed: _saving ? null : _close),
        if (_editingId != null) ...[
          const SizedBox(height: 16),
          if (!_confirmDelete)
            GestureDetector(onTap: _saving ? null : () => setState(() => _confirmDelete = true), child: Text('Delete this education', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.red)))
          else ...[
            // TODO(QUESTION) OQ-333: the delete confirmation wording is mine; the web asks in its own dialog.
            InfoBanner(danger: true, title: 'Delete ${d.levelLabel(_level)} at ${_school.text.trim().isEmpty ? 'this school' : _school.text.trim()}?', body: 'It is removed from your profile.'),
            const SizedBox(height: 10),
            OneButton(_saving && _deleting ? 'Deleting' : 'Delete', kind: OneButtonKind.primary, onPressed: _saving ? null : _delete),
            const SizedBox(height: 10),
            OneButton('Keep it', onPressed: _saving ? null : () => setState(() => _confirmDelete = false)),
          ],
        ],
        if (banner != null) ...[const SizedBox(height: 16), banner],
      ]),
    );
  }
}
