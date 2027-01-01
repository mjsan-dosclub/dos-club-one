import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/unsaved.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/certifications_controller.dart';
import '../skills/certifications_models.dart';
import '../skills/tools_models.dart' show ItemFailure, ItemSaveResult;
import 'loading_screen.dart';
import 'profile_pickers.dart';

/// Certifications, edited on the phone (DC-317, OQ-333). No board draws it: fields, limit and wording are the web's Certifications section, in the app's field style.
class CertificationsScreen extends ConsumerStatefulWidget {
  const CertificationsScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  ConsumerState<CertificationsScreen> createState() => _CertificationsScreenState();
}

class _CertificationsScreenState extends ConsumerState<CertificationsScreen> {
  final _name = TextEditingController(), _issuer = TextEditingController(), _credId = TextEditingController(), _url = TextEditingController();
  bool _formOpen = false, _saving = false, _confirmDelete = false, _deleting = false, _noExpiry = false;
  String? _editingId, _notice, _message;
  String _id = '', _im = '', _iy = '', _xd = '', _xm = '', _xy = ''; // issue and expiry: day, month, year ('' when not set)
  List<String> _skills = [];
  Map<String, String> _errors = {};
  ItemFailure _failure = ItemFailure.none;

  String _was = ''; // the form as it was opened
  String _now() => [_name.text, _issuer.text, _credId.text, _url.text, '$_noExpiry', _id, _im, _iy, _xd, _xm, _xy, _skills.join(',')].join('\u0001');

  @override
  void dispose() {
    for (final x in [_name, _issuer, _credId, _url]) {
      x.dispose();
    }
    super.dispose();
  }

  void _split(String? date, void Function(String d, String m, String y) set) => date == null ? set('', '', '') : set(date.substring(8, 10), date.substring(5, 7), date.substring(0, 4));

  void _open([CertificationEntry? c]) {
    setState(() {
      _formOpen = true;
      _editingId = c?.id;
      _name.text = c?.name ?? '';
      _issuer.text = c?.issuer ?? '';
      _credId.text = c?.credentialId ?? '';
      _url.text = c?.url ?? '';
      _noExpiry = c?.noExpiry ?? false;
      _split(c?.issueDate, (d, m, y) {
        _id = d;
        _im = m;
        _iy = y;
      });
      _split(c?.expiryDate, (d, m, y) {
        _xd = d;
        _xm = m;
        _xy = y;
      });
      _skills = [...?c?.skillCodes];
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
    final issue = dayValue(_id, _im, _iy), expiry = dayValue(_xd, _xm, _xy);
    if (issue == null || expiry == null) {
      // TODO(QUESTION) OQ-333: wording mine; the web's date box cannot be half filled.
      setState(() {
        _errors = {if (issue == null) 'issueDate': 'Choose the day, month and year.', if (expiry == null) 'expiryDate': 'Choose the day, month and year.'};
        _message = null;
        _failure = ItemFailure.fields;
      });
      return;
    }
    final name = _name.text.trim();
    setState(() {
      _saving = true;
      _deleting = false;
      _errors = {};
      _message = null;
      _failure = ItemFailure.none;
    });
    final input = CertificationInput(name: name, issuer: _issuer.text.trim(), issueDate: issue, expiryDate: expiry, noExpiry: _noExpiry, credentialId: _credId.text.trim(), url: _url.text.trim(), skillCodes: _skills);
    final r = await ref.read(certificationsProvider.notifier).save(id: _editingId, input: input);
    _finish(r, done: _editingId == null ? 'Added. $name is on your profile.' : 'Saved. Your changes to $name are on your profile.');
  }

  Future<void> _delete() async {
    final name = _name.text.trim();
    setState(() {
      _saving = true;
      _deleting = true;
      _message = null;
      _failure = ItemFailure.none;
    });
    _finish(await ref.read(certificationsProvider.notifier).delete(_editingId!), done: 'Deleted. $name is removed from your profile.');
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final data = ref.watch(certificationsProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(certificationsProvider.notifier).refresh) : const LoadingScreen();
    } else {
      body = RefreshIndicator(
        onRefresh: ref.read(certificationsProvider.notifier).refresh,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Certifications', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            Padding(padding: const EdgeInsets.only(top: 4), child: Text('Courses and credentials', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
            const SizedBox(height: pageGap),
            if (_formOpen) _form(c, d) else ...[
              if (_notice != null) SavedNotice(_notice!),
              OneCard(
                child: d.items.isEmpty
                    ? Text('Add courses and certifications (e.g. NPTEL, AWS, Google, Coursera, Microsoft), ideally with a credential link.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))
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
              if (d.items.length >= d.max) Text('You can add up to ${d.max} here. Remove one first.', style: TextStyle(fontSize: 12.5, color: c.muted)) else OneButton('Add certification', kind: OneButtonKind.primary, onPressed: _open),
            ],
          ]),
        ),
      );
    }
    final banner = failureBanner(_failure, message: _message, what: _deleting ? 'Not deleted' : 'Not saved', done: _deleting ? 'deleted' : 'saved');
    return LeaveGuard(
      watch: [_name, _issuer, _credId, _url],
      dirty: () => _formOpen && _now() != _was,
      onLeave: widget.onBack,
      builder: (context, back) => Scaffold(backgroundColor: c.bg, body: SafeArea(child: Column(children: [
        OneTopBar(title: 'Certifications', onBack: back),
        Expanded(child: body),
        if (_formOpen && d != null) SaveBar(children: [if (banner != null) ...[banner, const SizedBox(height: 12)], OneButton(_saving && !_deleting ? 'Saving' : 'Save', kind: OneButtonKind.primary, onPressed: _saving ? null : _save)]),
      ]))),
    );
  }

  /// The web's lines: "name · issuer", then "Issued Jun 2026 · No expiry or Expires Jun 2029 · ID abc".
  Widget _row(OneColors c, CertificationsData d, CertificationEntry e) {
    final meta = '${e.issueDate != null ? 'Issued ${fmtDay(e.issueDate)}' : ''}${e.noExpiry ? ' · No expiry' : (e.expiryDate != null ? ' · Expires ${fmtDay(e.expiryDate)}' : '')}${e.credentialId != null && e.credentialId!.isNotEmpty ? ' · ID ${e.credentialId}' : ''}';
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text('${e.name} · ${e.issuer}', style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600)),
      if (e.url != null) Text(e.url!, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, color: c.blue)),
      if (meta.isNotEmpty) Text(meta, style: TextStyle(fontSize: 12.5, color: c.muted)),
      if (e.skillCodes.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 4), child: Text(e.skillCodes.map(d.skillName).join(' · '), style: TextStyle(fontSize: 12.5, color: c.blue))),
    ]);
  }

  Widget _text(String label, TextEditingController ctl, String key, {bool required = false, String? hint, TextInputType? type}) => Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: OneField(label: label, required: required, error: _errors[key], child: OneInput(controller: ctl, invalid: _errors.containsKey(key), placeholder: hint, keyboardType: type, semanticsLabel: label)),
      );

  Widget _form(OneColors c, CertificationsData d) {
    return OneCard(
      padding: 18,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        MonoLabel(_editingId == null ? 'Add certification' : 'Edit certification'),
        const SizedBox(height: 12),
        _text('Certification name', _name, 'name', required: true),
        _text('Issued by', _issuer, 'issuer', required: true, hint: 'e.g. NPTEL, AWS, Google'),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: DatePick(label: 'Issue date', day: _id, month: _im, year: _iy, yearList: pastYears(), error: _errors['issueDate'], onChanged: (dd, m, y) => setState(() {
          _id = dd;
          _im = m;
          _iy = y;
        }))),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: DatePick(label: 'Expiry date', day: _xd, month: _xm, year: _xy, error: _errors['expiryDate'], onChanged: (dd, m, y) => setState(() {
          _xd = dd;
          _xm = m;
          _xy = y;
        }))),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: OneCheck(value: _noExpiry, onChanged: (v) => setState(() => _noExpiry = v), label: 'This credential does not expire')),
        _text('Credential ID', _credId, 'credentialId'),
        _text('Credential link', _url, 'url', hint: 'https://…', type: TextInputType.url),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: SkillPicker(label: 'Related skills', catalog: d.catalog, selected: _skills, error: _errors['skillCodes'], onChanged: (v) => setState(() => _skills = v))),
        OneButton('Cancel', onPressed: _saving ? null : _close),
        if (_editingId != null) ...[
          const SizedBox(height: 16),
          if (!_confirmDelete)
            GestureDetector(onTap: _saving ? null : () => setState(() => _confirmDelete = true), child: Text('Delete this certification', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.red)))
          else ...[
            // TODO(QUESTION) OQ-333: the delete confirmation wording is mine; the web asks in its own dialog.
            InfoBanner(danger: true, title: 'Delete ${_name.text.trim().isEmpty ? 'this certification' : _name.text.trim()}?', body: 'It is removed from your profile.'),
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
