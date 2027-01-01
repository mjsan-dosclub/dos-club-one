import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/format.dart';
import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/unsaved.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/internships_controller.dart';
import '../skills/internships_models.dart';
import '../skills/tools_models.dart' show ItemFailure, ItemSaveResult;
import 'loading_screen.dart';
import 'profile_pickers.dart';

/// Internships, edited on the phone (DC-316, OQ-333, OQ-335). No board draws it: fields, limit and wording are the web's Internships section, in the app's field style.
class InternshipsScreen extends ConsumerStatefulWidget {
  const InternshipsScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  ConsumerState<InternshipsScreen> createState() => _InternshipsScreenState();
}

class _InternshipsScreenState extends ConsumerState<InternshipsScreen> {
  final _org = TextEditingController(), _role = TextEditingController(), _location = TextEditingController(), _stipend = TextEditingController(), _desc = TextEditingController();
  bool _formOpen = false, _saving = false, _confirmDelete = false, _deleting = false;
  String? _editingId, _notice, _message;
  String _mode = '';
  bool _endCleared = false; // the finish was cleared because a later start made it earlier than the start (DC-323)
  String _sm = '', _sy = '', _em = '', _ey = ''; // month "01".."12" and year, or '' when not set
  List<String> _skills = [];
  Map<String, String> _errors = {};
  ItemFailure _failure = ItemFailure.none;

  String _was = ''; // the form as it was opened
  String _now() => [_org.text, _role.text, _location.text, _stipend.text, _desc.text, _mode, _sm, _sy, _em, _ey, _skills.join(',')].join('\u0001');

  @override
  void dispose() {
    for (final x in [_org, _role, _location, _stipend, _desc]) {
      x.dispose();
    }
    super.dispose();
  }

  void _open([InternshipEntry? i]) {
    setState(() {
      _formOpen = true;
      _editingId = i?.id;
      _org.text = i?.organisation ?? '';
      _role.text = i?.role ?? '';
      _location.text = i?.location ?? '';
      _stipend.text = i?.stipendMonthly?.toString() ?? '';
      _desc.text = i?.description ?? '';
      _mode = i?.workMode ?? '';
      _sy = i?.startMonth.substring(0, 4) ?? '';
      _sm = i?.startMonth.substring(5) ?? '';
      _ey = i?.endMonth?.substring(0, 4) ?? '';
      _em = i?.endMonth?.substring(5) ?? '';
      _skills = [...?i?.skillCodes];
      _errors = {};
      _message = null;
      _failure = ItemFailure.none;
      _confirmDelete = false;
      _endCleared = false;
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

  String get _name => '${_role.text.trim()} at ${_org.text.trim()}';

  Future<void> _save() async {
    final name = _name;
    setState(() {
      _saving = true;
      _deleting = false;
      _errors = {};
      _message = null;
      _failure = ItemFailure.none;
    });
    final input = InternshipInput(organisation: _org.text.trim(), role: _role.text.trim(), location: _location.text.trim(), workMode: _mode, startMonth: monthValue(_sm, _sy), endMonth: monthValue(_em, _ey), stipendMonthly: _stipend.text.trim(), description: _desc.text.trim(), skillCodes: _skills);
    final r = await ref.read(internshipsProvider.notifier).save(id: _editingId, input: input);
    _finish(r, done: _editingId == null ? 'Added. $name is on your profile.' : 'Saved. Your changes to $name are on your profile.');
  }

  Future<void> _delete() async {
    final name = _name;
    setState(() {
      _saving = true;
      _deleting = true;
      _message = null;
      _failure = ItemFailure.none;
    });
    _finish(await ref.read(internshipsProvider.notifier).delete(_editingId!), done: 'Deleted. $name is removed from your profile.');
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final data = ref.watch(internshipsProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(internshipsProvider.notifier).refresh) : const LoadingScreen();
    } else {
      body = RefreshIndicator(
        onRefresh: ref.read(internshipsProvider.notifier).refresh,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Internships', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            Padding(padding: const EdgeInsets.only(top: 4), child: Text('Where you worked', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
            const SizedBox(height: pageGap),
            if (_formOpen) _form(c, d) else ...[
              if (_notice != null) SavedNotice(_notice!),
              OneCard(
                child: d.items.isEmpty
                    ? Text('Add any internship, including short virtual or college-arranged ones.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))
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
                                Expanded(child: _row(c, d, d.items[i])),
                                Text('Edit', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.blue)),
                              ]),
                            ),
                          ),
                      ]),
              ),
              const SizedBox(height: pageGap),
              if (d.items.length >= d.max) Text('You can add up to ${d.max} here. Remove one first.', style: TextStyle(fontSize: 12.5, color: c.muted)) else OneButton('Add internship', kind: OneButtonKind.primary, onPressed: _open),
            ],
          ]),
        ),
      );
    }
    final banner = failureBanner(_failure, message: _message, what: _deleting ? 'Not deleted' : 'Not saved', done: _deleting ? 'deleted' : 'saved');
    return LeaveGuard(
      watch: [_org, _role, _location, _stipend, _desc],
      dirty: () => _formOpen && _now() != _was,
      onLeave: widget.onBack,
      builder: (context, back) => Scaffold(backgroundColor: c.bg, body: SafeArea(child: Column(children: [
        OneTopBar(title: 'Internships', onBack: back),
        Expanded(child: body),
        if (_formOpen && d != null) SaveBar(children: [if (banner != null) ...[banner, const SizedBox(height: 12)], OneButton(_saving && !_deleting ? 'Saving' : 'Save', kind: OneButtonKind.primary, onPressed: _saving ? null : _save)]),
      ]))),
    );
  }

  Widget _row(OneColors c, InternshipsData d, InternshipEntry i) {
    final meta = [monthRange(i.startMonth, i.endMonth), i.location, i.workMode != null ? d.workModeLabel(i.workMode!) : null].where((s) => s != null && s.isNotEmpty).join(' · ');
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text('${i.role} · ${i.organisation}', style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600)),
      if (meta.isNotEmpty) Text(meta, style: TextStyle(fontSize: 12.5, color: c.muted)),
      Padding(padding: const EdgeInsets.only(top: 4), child: Text(i.description, maxLines: 3, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13.5, height: 1.4))),
      if (i.skillCodes.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 4), child: Text(i.skillCodes.map(d.skillName).join(' · '), style: TextStyle(fontSize: 12.5, color: c.blue))),
    ]);
  }

  Widget _text(String label, TextEditingController ctl, String key, {bool required = false, String? hint, TextInputType? type, bool digits = false, int? max}) => Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: OneField(label: label, required: required, error: _errors[key], child: OneInput(controller: ctl, invalid: _errors.containsKey(key), placeholder: hint, keyboardType: type, digitsOnly: digits, maxLength: max, semanticsLabel: label)),
      );

  Widget _form(OneColors c, InternshipsData d) {
    return OneCard(
      padding: 18,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        MonoLabel(_editingId == null ? 'Add internship' : 'Edit internship'),
        const SizedBox(height: 12),
        _text('Organisation', _org, 'organisation', required: true),
        _text('Role / title', _role, 'role', required: true),
        _text('Location', _location, 'location'),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: OneField(label: 'Work mode', error: _errors['workMode'], child: OneSelect<String>(value: _mode, options: ['', for (final t in d.workModes) t.value], labelOf: d.workModeLabel, onChanged: (v) => setState(() => _mode = v)))),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: MonthPick(label: 'Started', required: true, month: _sm, year: _sy, error: _errors['startMonth'], maxMonth: istMonth(), onChanged: (m, y) => setState(() {
          _sm = m;
          _sy = y;
          _endCleared = false;
          if (_sm.isNotEmpty && _sy.isNotEmpty && _em.isNotEmpty && _ey.isNotEmpty && monthValue(_em, _ey).compareTo(monthValue(_sm, _sy)) < 0) {
            _em = '';
            _ey = '';
            _endCleared = true;
          }
        }))),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: MonthPick(label: 'Ended (blank = ongoing)', month: _em, year: _ey, error: _errors['endMonth'], minMonth: _sm.isNotEmpty && _sy.isNotEmpty ? monthValue(_sm, _sy) : (_sy.isNotEmpty ? '$_sy-01' : null), maxMonth: istMonth(), onChanged: (m, y) => setState(() {
          _endCleared = false;
          _em = m;
          _ey = y;
        }))),
        if (_endCleared) Padding(padding: const EdgeInsets.only(bottom: 16), child: Text('Ended was cleared because it was before the new start. Choose it again.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
        _text('Stipend per month (₹, optional)', _stipend, 'stipendMonthly', type: TextInputType.number, digits: true, max: 7),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: OneField(label: 'What did you do?', required: true, error: _errors['description'], child: OneInput(controller: _desc, lines: 5, maxLength: 1500, invalid: _errors.containsKey('description'), semanticsLabel: 'What did you do'))),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: SkillPicker(label: 'Skills used', catalog: d.catalog, selected: _skills, error: _errors['skillCodes'], onChanged: (v) => setState(() => _skills = v))),
        OneButton('Cancel', onPressed: _saving ? null : _close),
        if (_editingId != null) ...[
          const SizedBox(height: 16),
          if (!_confirmDelete)
            GestureDetector(onTap: _saving ? null : () => setState(() => _confirmDelete = true), child: Text('Delete this internship', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.red)))
          else ...[
            // TODO(QUESTION) OQ-333: the delete confirmation wording is mine; the web asks in its own dialog.
            InfoBanner(danger: true, title: 'Delete ${_role.text.trim().isEmpty && _org.text.trim().isEmpty ? 'this internship' : _name}?', body: 'It is removed from your profile.'),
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
