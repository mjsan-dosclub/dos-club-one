import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/unsaved.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/accomplishments_controller.dart';
import '../skills/accomplishments_models.dart';
import '../skills/tools_models.dart' show ItemFailure, ItemSaveResult;
import 'loading_screen.dart';
import 'profile_pickers.dart';

/// Accomplishments, edited on the phone (DC-318, OQ-333). No board draws it: fields, limit and wording are the web's Accomplishments section, in the app's field style.
class AccomplishmentsScreen extends ConsumerStatefulWidget {
  const AccomplishmentsScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  ConsumerState<AccomplishmentsScreen> createState() => _AccomplishmentsScreenState();
}

class _AccomplishmentsScreenState extends ConsumerState<AccomplishmentsScreen> {
  final _title = TextEditingController(), _issuer = TextEditingController(), _url = TextEditingController(), _desc = TextEditingController();
  bool _formOpen = false, _saving = false, _confirmDelete = false, _deleting = false;
  String? _editingId, _notice, _message;
  String _type = '';
  String _dd = '', _dm = '', _dy = ''; // day, month, year ('' when not set)
  Map<String, String> _errors = {};
  ItemFailure _failure = ItemFailure.none;

  String _was = ''; // the form as it was opened
  String _now() => [_title.text, _issuer.text, _url.text, _desc.text, _type, _dd, _dm, _dy].join('\u0001');

  @override
  void dispose() {
    for (final x in [_title, _issuer, _url, _desc]) {
      x.dispose();
    }
    super.dispose();
  }

  void _open([AccomplishmentEntry? a]) {
    setState(() {
      _formOpen = true;
      _editingId = a?.id;
      _type = a?.type ?? '';
      _title.text = a?.title ?? '';
      _issuer.text = a?.issuer ?? '';
      _url.text = a?.url ?? '';
      _desc.text = a?.description ?? '';
      final date = a?.date;
      _dd = date?.substring(8, 10) ?? '';
      _dm = date?.substring(5, 7) ?? '';
      _dy = date?.substring(0, 4) ?? '';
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
    final date = dayValue(_dd, _dm, _dy);
    if (date == null) {
      // TODO(QUESTION) OQ-333: wording mine; the web's date box cannot be half filled.
      setState(() {
        _errors = {'date': 'Choose the day, month and year.'};
        _message = null;
        _failure = ItemFailure.fields;
      });
      return;
    }
    final title = _title.text.trim();
    setState(() {
      _saving = true;
      _deleting = false;
      _errors = {};
      _message = null;
      _failure = ItemFailure.none;
    });
    final input = AccomplishmentInput(type: _type, title: title, issuer: _issuer.text.trim(), date: date, url: _url.text.trim(), description: _desc.text.trim());
    final r = await ref.read(accomplishmentsProvider.notifier).save(id: _editingId, input: input);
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
    _finish(await ref.read(accomplishmentsProvider.notifier).delete(_editingId!), done: 'Deleted. $title is removed from your profile.');
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final data = ref.watch(accomplishmentsProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(accomplishmentsProvider.notifier).refresh) : const LoadingScreen();
    } else {
      body = RefreshIndicator(
        onRefresh: ref.read(accomplishmentsProvider.notifier).refresh,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Accomplishments', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            Padding(padding: const EdgeInsets.only(top: 4), child: Text('Awards and achievements', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
            const SizedBox(height: pageGap),
            if (_formOpen) _form(c, d) else ...[
              if (_notice != null) SavedNotice(_notice!),
              OneCard(
                child: d.items.isEmpty
                    ? Text('Awards, hackathons, papers, open-source contributions, club or volunteer leadership all count.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))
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
              if (d.items.length >= d.max) Text('You can add up to ${d.max} here. Remove one first.', style: TextStyle(fontSize: 12.5, color: c.muted)) else OneButton('Add accomplishment', kind: OneButtonKind.primary, onPressed: _open),
            ],
          ]),
        ),
      );
    }
    final banner = failureBanner(_failure, message: _message, what: _deleting ? 'Not deleted' : 'Not saved', done: _deleting ? 'deleted' : 'saved');
    return LeaveGuard(
      watch: [_title, _issuer, _url, _desc],
      dirty: () => _formOpen && _now() != _was,
      onLeave: widget.onBack,
      builder: (context, back) => Scaffold(backgroundColor: c.bg, body: SafeArea(child: Column(children: [
        OneTopBar(title: 'Accomplishments', onBack: back),
        Expanded(child: body),
        if (_formOpen && d != null) SaveBar(children: [if (banner != null) ...[banner, const SizedBox(height: 12)], OneButton(_saving && !_deleting ? 'Saving' : 'Save', kind: OneButtonKind.primary, onPressed: _saving ? null : _save)]),
      ]))),
    );
  }

  /// The web's lines: the type and title, the link, then "organiser · Sept 2026" and the details.
  Widget _row(OneColors c, AccomplishmentsData d, AccomplishmentEntry a) {
    final meta = [if (a.issuer != null && a.issuer!.isNotEmpty) a.issuer!, if (a.date != null) fmtDay(a.date)].join(' · ');
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text.rich(TextSpan(children: [
        TextSpan(text: a.title, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600)),
        TextSpan(text: '  ${d.typeLabel(a.type)}', style: TextStyle(fontSize: 12.5, color: c.muted)),
      ])),
      if (a.url != null) Text(a.url!, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, color: c.blue)),
      if (meta.isNotEmpty) Text(meta, style: TextStyle(fontSize: 12.5, color: c.muted)),
      if (a.description != null && a.description!.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 4), child: Text(a.description!, maxLines: 3, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13.5, height: 1.4))),
    ]);
  }

  Widget _text(String label, TextEditingController ctl, String key, {bool required = false, String? hint, TextInputType? type}) => Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: OneField(label: label, required: required, error: _errors[key], child: OneInput(controller: ctl, invalid: _errors.containsKey(key), placeholder: hint, keyboardType: type, semanticsLabel: label)),
      );

  Widget _form(OneColors c, AccomplishmentsData d) {
    return OneCard(
      padding: 18,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        MonoLabel(_editingId == null ? 'Add accomplishment' : 'Edit accomplishment'),
        const SizedBox(height: 12),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: OneField(label: 'Type', required: true, error: _errors['type'], child: OneSelect<String>(value: _type, options: ['', for (final t in d.types) t.value], labelOf: d.typeLabel, onChanged: (v) => setState(() => _type = v)))),
        _text('Title', _title, 'title', required: true, hint: 'e.g. Winner, Smart India Hackathon 2026'),
        _text('Organiser / publisher', _issuer, 'issuer'),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: DatePick(label: 'Date', day: _dd, month: _dm, year: _dy, yearList: pastYears(), error: _errors['date'], onChanged: (dd, m, y) => setState(() {
          _dd = dd;
          _dm = m;
          _dy = y;
        }))),
        _text('Link', _url, 'url', hint: 'https://…', type: TextInputType.url),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: OneField(label: 'Details', error: _errors['description'], child: OneInput(controller: _desc, lines: 5, maxLength: 1000, invalid: _errors.containsKey('description'), semanticsLabel: 'Details'))),
        OneButton('Cancel', onPressed: _saving ? null : _close),
        if (_editingId != null) ...[
          const SizedBox(height: 16),
          if (!_confirmDelete)
            GestureDetector(onTap: _saving ? null : () => setState(() => _confirmDelete = true), child: Text('Delete this accomplishment', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.red)))
          else ...[
            // TODO(QUESTION) OQ-333: the delete confirmation wording is mine; the web asks in its own dialog.
            InfoBanner(danger: true, title: 'Delete ${_title.text.trim().isEmpty ? 'this accomplishment' : _title.text.trim()}?', body: 'It is removed from your profile.'),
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
