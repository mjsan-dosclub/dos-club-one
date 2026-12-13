import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/projects_controller.dart';
import '../skills/projects_models.dart';
import '../skills/tools_models.dart' show ItemFailure, ItemSaveResult;
import 'loading_screen.dart';

const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec']; // as the web writes them (en-IN)

/// "Jun 2026", from "2026-06"; empty when not set.
String _fmtMonth(String? m) {
  if (m == null || !RegExp(r'^\d{4}-\d{2}$').hasMatch(m)) return '';
  return '${_months[int.parse(m.substring(5)) - 1]} ${m.substring(0, 4)}';
}

/// "Jun 2026 – Sep 2026", or "Jun 2026 – Present" while ongoing (the web's wording).
String projectRange(String? start, String? end) => '${_fmtMonth(start)}${start != null ? ' – ' : ''}${end != null ? _fmtMonth(end) : (start != null ? 'Present' : '')}';

/// Projects, edited on the phone (DC-314, OQ-333). No board draws it: fields, limits and wording are the web's Projects section, in the app's field style.
class ProjectsScreen extends ConsumerStatefulWidget {
  const ProjectsScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  ConsumerState<ProjectsScreen> createState() => _ProjectsScreenState();
}

class _ProjectsScreenState extends ConsumerState<ProjectsScreen> {
  final _title = TextEditingController(), _role = TextEditingController(), _url = TextEditingController(), _desc = TextEditingController(), _search = TextEditingController();
  bool _formOpen = false, _saving = false, _confirmDelete = false, _deleting = false;
  String? _editingId, _notice, _message;
  String _type = 'ACADEMIC';
  String _sm = '', _sy = '', _em = '', _ey = ''; // month "01".."12" and year, or '' when not set
  List<String> _skills = [];
  Map<String, String> _errors = {};
  ItemFailure _failure = ItemFailure.none;

  @override
  void initState() {
    super.initState();
    _search.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    for (final x in [_title, _role, _url, _desc, _search]) {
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
      _search.clear();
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
      _notice = null;
    });
  }

  void _close() => setState(() {
        _formOpen = false;
        _editingId = null;
        _confirmDelete = false;
      });

  /// "YYYY-MM" when both are chosen; a half-chosen month is sent as it is so the server answers "Use month and year".
  String _month(String m, String y) => m.isEmpty && y.isEmpty ? '' : '$y-$m';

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
    final input = ProjectInput(title: title, projectType: _type, role: _role.text.trim(), url: _url.text.trim(), startMonth: _month(_sm, _sy), endMonth: _month(_em, _ey), description: _desc.text.trim(), skillCodes: _skills);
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
              if (_notice != null) ...[InfoBanner(title: 'Done', body: _notice!), const SizedBox(height: pageGap)],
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
    return Scaffold(backgroundColor: c.bg, body: SafeArea(child: Column(children: [OneTopBar(title: 'Projects', onBack: widget.onBack), Expanded(child: body)])));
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

  Widget _monthPick(String label, String m, String y, String? error, void Function(String m, String y) set) {
    final years = [for (var v = 2040; v >= 1990; v--) '$v'];
    return OneField(
      label: label,
      error: error,
      child: Row(children: [
        Expanded(child: OneSelect<String>(value: m, options: ['', for (var i = 1; i <= 12; i++) i.toString().padLeft(2, '0')], labelOf: (v) => v.isEmpty ? 'Month' : _months[int.parse(v) - 1], onChanged: (v) => setState(() => set(v, y)))),
        const SizedBox(width: 10),
        Expanded(child: OneSelect<String>(value: y, options: ['', ...years], labelOf: (v) => v.isEmpty ? 'Year' : v, onChanged: (v) => setState(() => set(m, v)))),
      ]),
    );
  }

  Widget _form(OneColors c, ProjectsData d) {
    final q = _search.text.trim().toLowerCase();
    final matches = q.isEmpty ? <dynamic>[] : d.catalog.where((s) => !_skills.contains(s.code) && (s.name.toLowerCase().contains(q) || s.code.toLowerCase() == q)).take(6).toList();
    final banner = failureBanner(_failure, message: _message, what: _deleting ? 'Not deleted' : 'Not saved', done: _deleting ? 'deleted' : 'saved');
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
        _monthPick('Started', _sm, _sy, _errors['startMonth'], (m, y) {
          _sm = m;
          _sy = y;
        }),
        const SizedBox(height: 16),
        _monthPick('Finished (blank = ongoing)', _em, _ey, _errors['endMonth'], (m, y) {
          _em = m;
          _ey = y;
        }),
        const SizedBox(height: 16),
        OneField(label: 'What did you build and what was your part?', required: true, error: _errors['description'], child: OneInput(controller: _desc, lines: 5, maxLength: 1000, invalid: _errors.containsKey('description'), semanticsLabel: 'What did you build and what was your part')),
        const SizedBox(height: 16),
        OneField(label: 'Skills used (up to 10)', error: _errors['skillCodes'], child: OneInput(controller: _search, placeholder: 'Search, e.g. Python', semanticsLabel: 'Search skills')),
        if (_skills.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Wrap(spacing: 8, runSpacing: 6, children: [
              for (final code in _skills)
                GestureDetector(onTap: () => setState(() => _skills = [..._skills]..remove(code)), child: Text('${d.skillName(code)} ✕', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: c.blue))),
            ]),
          ),
        if (q.isNotEmpty && matches.isEmpty) Padding(padding: const EdgeInsets.only(top: 8), child: Text('No skill matches "${_search.text.trim()}". Try another word.', style: TextStyle(fontSize: 13, color: c.muted))),
        for (final m in matches)
          GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => setState(() {
              if (_skills.length < 10) _skills = [..._skills, m.code as String];
              _search.clear();
            }),
            child: Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Text.rich(TextSpan(children: [TextSpan(text: m.name as String, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600)), TextSpan(text: '  ${m.category}', style: TextStyle(fontSize: 12.5, color: c.muted))]))),
          ),
        const SizedBox(height: 16),
        OneButton(_saving && !_deleting ? 'Saving' : 'Save', kind: OneButtonKind.primary, onPressed: _saving ? null : _save),
        const SizedBox(height: 10),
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
        if (banner != null) ...[const SizedBox(height: 16), banner],
      ]),
    );
  }
}
