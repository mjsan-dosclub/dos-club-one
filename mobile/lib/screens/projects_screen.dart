import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/format.dart';
import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/unsaved.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/projects_controller.dart';
import '../skills/projects_models.dart';
import '../skills/tools_models.dart' show ItemFailure, ItemSaveResult;
import 'loading_screen.dart';
import 'profile_pickers.dart';

/// "Jun 2026 – Sept 2026" for a project's dates (kept under this name for the tests).
String projectRange(String? start, String? end) => monthRange(start, end);

/// Projects, edited on the phone (DC-314, OQ-333). No board draws it: fields, limits and wording are the web's Projects section, in the app's field style.
class ProjectsScreen extends ConsumerStatefulWidget {
  const ProjectsScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  ConsumerState<ProjectsScreen> createState() => _ProjectsScreenState();
}

class _ProjectsScreenState extends ConsumerState<ProjectsScreen> {
  final _title = TextEditingController(), _role = TextEditingController(), _url = TextEditingController(), _desc = TextEditingController();
  bool _formOpen = false, _saving = false, _confirmDelete = false, _deleting = false;
  String? _editingId, _notice, _message;
  String _type = 'ACADEMIC';
  bool _endCleared = false; // the finish was cleared because a later start made it earlier than the start (DC-323)
  String _sm = '', _sy = '', _em = '', _ey = ''; // month "01".."12" and year, or '' when not set
  List<String> _skills = [];
  Map<String, String> _errors = {};
  ItemFailure _failure = ItemFailure.none;

  String _was = ''; // the form as it was opened
  String _now() => [_title.text, _role.text, _url.text, _desc.text, _type, _sm, _sy, _em, _ey, _skills.join(',')].join('\u0001');

  @override
  void dispose() {
    for (final x in [_title, _role, _url, _desc]) {
      x.dispose();
    }
    super.dispose();
  }

  void _open([ProjectItem? p]) {
    setState(() {
      _formOpen = true;
      _editingId = p?.id;
      _title.text = p?.title ?? '';
      _role.text = p?.role ?? '';
      _url.text = p?.url ?? '';
      _desc.text = p?.description ?? '';
      _type = p?.projectType ?? 'ACADEMIC';
      _sy = p?.startMonth?.substring(0, 4) ?? '';
      _sm = p?.startMonth?.substring(5) ?? '';
      _ey = p?.endMonth?.substring(0, 4) ?? '';
      _em = p?.endMonth?.substring(5) ?? '';
      _skills = [...?p?.skillCodes];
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

  Future<void> _save() async {
    final title = _title.text.trim();
    setState(() {
      _saving = true;
      _deleting = false;
      _errors = {};
      _message = null;
      _failure = ItemFailure.none;
    });
    final input = ProjectInput(title: title, projectType: _type, role: _role.text.trim(), url: _url.text.trim(), startMonth: monthValue(_sm, _sy), endMonth: monthValue(_em, _ey), description: _desc.text.trim(), skillCodes: _skills);
    final r = await ref.read(projectsProvider.notifier).save(id: _editingId, input: input);
    _finish(r, done: _editingId == null ? 'Added. $title is on your profile.' : 'Saved. Your changes to $title are on your profile.');
  }

  Future<void> _delete() async {
    final title = _title.text.trim();
    setState(() {
      _saving = true;
      _deleting = true;
      _message = null;
      _failure = ItemFailure.none;
    });
    _finish(await ref.read(projectsProvider.notifier).delete(_editingId!), done: 'Deleted. $title is removed from your profile.');
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final data = ref.watch(projectsProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(projectsProvider.notifier).refresh) : const LoadingScreen();
    } else {
      body = RefreshIndicator(
        onRefresh: ref.read(projectsProvider.notifier).refresh,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Projects', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            Padding(padding: const EdgeInsets.only(top: 4), child: Text('What you built', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
            const SizedBox(height: pageGap),
            if (_formOpen) _form(c, d) else ...[
              if (_notice != null) SavedNotice(_notice!),
              OneCard(
                child: d.items.isEmpty
                    ? Text('Projects show what you can actually do. Add at least two, with a GitHub or demo link.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))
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
              if (d.items.length >= d.max) Text('You can add up to ${d.max} projects. Remove one first.', style: TextStyle(fontSize: 12.5, color: c.muted)) else OneButton('Add project', kind: OneButtonKind.primary, onPressed: _open),
            ],
          ]),
        ),
      );
    }
    final banner = failureBanner(_failure, message: _message, what: _deleting ? 'Not deleted' : 'Not saved', done: _deleting ? 'deleted' : 'saved');
    return LeaveGuard(
      watch: [_title, _role, _url, _desc],
      dirty: () => _formOpen && _now() != _was,
      onLeave: widget.onBack,
      builder: (context, back) => Scaffold(backgroundColor: c.bg, body: SafeArea(child: Column(children: [
        OneTopBar(title: 'Projects', onBack: back),
        Expanded(child: body),
        if (_formOpen && d != null) SaveBar(children: [if (banner != null) ...[banner, const SizedBox(height: 12)], OneButton(_saving && !_deleting ? 'Saving' : 'Save', kind: OneButtonKind.primary, onPressed: _saving ? null : _save)]),
      ]))),
    );
  }

  Widget _row(OneColors c, ProjectsData d, ProjectItem p) {
    final meta = [if (p.role != null && p.role!.isNotEmpty) p.role!, projectRange(p.startMonth, p.endMonth)].where((s) => s.isNotEmpty).join(' · ');
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text.rich(TextSpan(children: [
        TextSpan(text: p.title, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600)),
        TextSpan(text: '  ${d.typeLabel(p.projectType)}', style: TextStyle(fontSize: 12.5, color: c.muted)),
      ])),
      if (p.url != null) Text(p.url!, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, color: c.blue)),
      if (meta.isNotEmpty) Text(meta, style: TextStyle(fontSize: 12.5, color: c.muted)),
      Padding(padding: const EdgeInsets.only(top: 4), child: Text(p.description, maxLines: 3, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13.5, height: 1.4))),
      if (p.skillCodes.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 4), child: Text(p.skillCodes.map(d.skillName).join(' · '), style: TextStyle(fontSize: 12.5, color: c.blue))),
    ]);
  }

  Widget _form(OneColors c, ProjectsData d) {
    return OneCard(
      padding: 18,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        MonoLabel(_editingId == null ? 'Add project' : 'Edit project'),
        const SizedBox(height: 12),
        OneField(label: 'Title', required: true, error: _errors['title'], child: OneInput(controller: _title, invalid: _errors.containsKey('title'), semanticsLabel: 'Title')),
        const SizedBox(height: 16),
        OneField(label: 'Type', required: true, child: OneSelect<String>(value: _type, options: [for (final t in d.types) t.value], labelOf: d.typeLabel, onChanged: (v) => setState(() => _type = v))),
        const SizedBox(height: 16),
        OneField(label: 'Your role', error: _errors['role'], child: OneInput(controller: _role, invalid: _errors.containsKey('role'), placeholder: 'e.g. Backend developer, team lead', semanticsLabel: 'Your role')),
        const SizedBox(height: 16),
        OneField(label: 'Link (GitHub, demo…)', error: _errors['url'], child: OneInput(controller: _url, keyboardType: TextInputType.url, invalid: _errors.containsKey('url'), placeholder: 'https://github.com/…', semanticsLabel: 'Link')),
        const SizedBox(height: 16),
        MonthPick(label: 'Started', month: _sm, year: _sy, error: _errors['startMonth'], maxMonth: istMonth(), onChanged: (m, y) => setState(() {
          _sm = m;
          _sy = y;
          _endCleared = false;
          if (_sm.isNotEmpty && _sy.isNotEmpty && _em.isNotEmpty && _ey.isNotEmpty && monthValue(_em, _ey).compareTo(monthValue(_sm, _sy)) < 0) {
            _em = '';
            _ey = '';
            _endCleared = true;
          }
        })),
        const SizedBox(height: 16),
        MonthPick(label: 'Finished (blank = ongoing)', month: _em, year: _ey, error: _errors['endMonth'], minMonth: _sm.isNotEmpty && _sy.isNotEmpty ? monthValue(_sm, _sy) : (_sy.isNotEmpty ? '$_sy-01' : null), maxMonth: istMonth(), onChanged: (m, y) => setState(() {
          _endCleared = false;
          _em = m;
          _ey = y;
        })),
        if (_endCleared) Padding(padding: const EdgeInsets.only(bottom: 16), child: Text('Finished was cleared because it was before the new start. Choose it again.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
        const SizedBox(height: 16),
        OneField(label: 'What did you build and what was your part?', required: true, error: _errors['description'], child: OneInput(controller: _desc, lines: 5, maxLength: 1000, invalid: _errors.containsKey('description'), semanticsLabel: 'What did you build and what was your part')),
        const SizedBox(height: 16),
        SkillPicker(label: 'Skills used (up to 10)', catalog: d.catalog, selected: _skills, error: _errors['skillCodes'], onChanged: (v) => setState(() => _skills = v)),
        const SizedBox(height: 16),
        OneButton('Cancel', onPressed: _saving ? null : _close),
        if (_editingId != null) ...[
          const SizedBox(height: 16),
          if (!_confirmDelete)
            GestureDetector(onTap: _saving ? null : () => setState(() => _confirmDelete = true), child: Text('Delete this project', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.red)))
          else ...[
            // TODO(QUESTION) OQ-333: the delete confirmation wording is mine; the web asks in its own dialog.
            InfoBanner(danger: true, title: 'Delete ${_title.text.trim().isEmpty ? 'this project' : _title.text.trim()}?', body: 'It is removed from your profile.'),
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
