import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/format.dart';
import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/unsaved.dart';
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

  String? _endCleared; // why the passing year was cleared (DC-323): a later start, or "Currently studying" switched off

  bool get _isSchool => _level == 'CLASS_10' || _level == 'CLASS_12';

  List<TextEditingController> get _all => [_school, _board, _course, _spec, _medium, _start, _end, _score];

  String _was = ''; // the form as it was opened
  String _now() => [_school.text, _board.text, _course.text, _spec.text, _medium.text, _start.text, _end.text, _score.text, _level, _grading, '$_ongoing'].join('\u0001');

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
      _endCleared = null;
      _errors = {};
      _message = null;
      _failure = ItemFailure.none;
      _confirmDelete = false;
      _notice = null;
      _was = _now();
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
              if (_notice != null) SavedNotice(_notice!),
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
    final banner = failureBanner(_failure, message: _message, what: _deleting ? 'Not deleted' : 'Not saved', done: _deleting ? 'deleted' : 'saved');
    return LeaveGuard(
      watch: [_school, _board, _course, _spec, _medium, _start, _end, _score],
      dirty: () => _formOpen && _now() != _was,
      onLeave: widget.onBack,
      builder: (context, back) => Scaffold(backgroundColor: c.bg, body: SafeArea(child: Column(children: [
        OneTopBar(title: 'Education', onBack: back),
        Expanded(child: body),
        if (_formOpen && d != null) SaveBar(children: [if (banner != null) ...[banner, const SizedBox(height: 12)], OneButton(_saving && !_deleting ? 'Saving' : 'Save', kind: OneButtonKind.primary, onPressed: _saving ? null : _save)]),
      ]))),
    );
  }

  Widget _text(String label, TextEditingController ctl, String key, {bool required = false, String? hint, TextInputType? type, bool digits = false, int? max}) => Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: OneField(label: label, required: required, error: _errors[key], child: OneInput(controller: ctl, invalid: _errors.containsKey(key), placeholder: hint, keyboardType: type, digitsOnly: digits, maxLength: max, semanticsLabel: label)),
      );

  // Labels and placeholders follow the chosen level (DC-323, OQ-338); the fields and the saved data are the same for every level.
  String get _courseLabel => switch (_level) { 'CLASS_10' => 'Course (optional)', 'CLASS_12' => 'Group / stream (optional)', _ => 'Course / degree' };
  String get _courseHint => switch (_level) { 'CLASS_10' => 'e.g. Matriculation', 'CLASS_12' => 'e.g. Science, Commerce', 'DIPLOMA' => 'e.g. Diploma in Mechanical Engineering', 'PG' => 'e.g. M.E., MBA', 'DOCTORATE' => 'e.g. Ph.D.', _ => 'e.g. B.E.' };
  String get _specLabel => _isSchool ? 'Main subjects (optional)' : 'Specialisation';
  String get _specHint => switch (_level) { 'CLASS_10' => 'e.g. Maths and Science', 'CLASS_12' => 'e.g. Physics, Chemistry, Maths', _ => 'e.g. Computer Science' };

  /// A year chosen from a list that stops at [last] (this year in India, or a few years on while currently studying) and starts at [first].
  Widget _yearField(String label, TextEditingController ctl, String key, {required int last, required int first, required VoidCallback onPicked}) {
    final years = [for (var v = last; v >= first; v--) '$v'];
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: OneField(label: label, error: _errors[key], child: OneSelect<String>(value: years.contains(ctl.text) ? ctl.text : '', options: ['', ...years], labelOf: (v) => v.isEmpty ? 'Year' : v, onChanged: (v) => setState(() {
            ctl.text = v;
            onPicked();
          }))),
    );
  }

  Widget _form(OneColors c, EducationData d) {
    final thisYear = istNow().year;
    return OneCard(
      padding: 18,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        MonoLabel(_editingId == null ? 'Add education' : 'Edit education'),
        const SizedBox(height: 12),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: OneField(label: 'Level', required: true, error: _errors['level'], child: OneSelect<String>(value: _level, options: [for (final t in d.levels) t.value], labelOf: d.levelLabel, onChanged: (v) => setState(() => _level = v)))),
        _text(_isSchool ? 'School' : 'College / institute', _school, 'institution', required: true),
        _text(_isSchool ? 'Board' : 'Board / university', _board, 'board', hint: _isSchool ? 'e.g. CBSE, State Board' : 'e.g. Anna University'),
        _text(_courseLabel, _course, 'course', hint: _courseHint),
        _text(_specLabel, _spec, 'specialization', hint: _specHint),
        _text('Medium of instruction', _medium, 'medium', hint: 'e.g. English, Tamil'),
        _yearField('Start year', _start, 'startYear', last: thisYear, first: 1990, onPicked: () {
          _endCleared = null;
          if (_start.text.isNotEmpty && _end.text.isNotEmpty && int.parse(_end.text) < int.parse(_start.text)) {
            _end.text = '';
            _endCleared = 'it was before the new start';
          }
        }),
        _yearField('End / passing year', _end, 'endYear', last: _ongoing ? thisYear + 8 : thisYear, first: _start.text.isEmpty ? 1990 : int.parse(_start.text), onPicked: () => _endCleared = null),
        if (_endCleared != null) Padding(padding: const EdgeInsets.only(bottom: 16), child: Text('End / passing year was cleared because $_endCleared. Choose it again.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: OneField(label: 'Grading system', required: true, error: _errors['gradingSystem'], child: OneSelect<String>(value: _grading, options: [for (final t in d.gradings) t.value], labelOf: d.gradingLabel, onChanged: (v) => setState(() => _grading = v)))),
        _text('Score', _score, 'score', hint: '% or CGPA as per grading system', type: const TextInputType.numberWithOptions(decimal: true), max: 6),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: OneCheck(value: _ongoing, onChanged: (v) => setState(() {
          _ongoing = v;
          if (!v && _end.text.isNotEmpty && int.parse(_end.text) > istNow().year) {
            _end.text = '';
            _endCleared = 'a future year only fits while you are currently studying';
          }
        }), label: 'Currently studying')),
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
      ]),
    );
  }
}
