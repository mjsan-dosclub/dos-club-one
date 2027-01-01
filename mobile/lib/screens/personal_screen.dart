import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/unsaved.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/personal_controller.dart';
import '../skills/personal_models.dart';
import '../skills/tools_models.dart' show ItemFailure;
import 'loading_screen.dart';
import 'profile_pickers.dart';

/// Personal details, edited on the phone (DC-319, OQ-333). No board draws it: fields, limits and wording are the web's Personal details section, in the app's field style.
class PersonalScreen extends ConsumerStatefulWidget {
  const PersonalScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  ConsumerState<PersonalScreen> createState() => _PersonalScreenState();
}

class _LangRow {
  _LangRow(String name, this.read, this.write, this.speak) : name = TextEditingController(text: name);
  final TextEditingController name;
  bool read, write, speak;
}

class _PersonalScreenState extends ConsumerState<PersonalScreen> {
  final _city = TextEditingController(), _state = TextEditingController(), _home = TextEditingController();
  final List<_LangRow> _langs = [];
  bool _ready = false, _saving = false;
  String _gender = '', _dd = '', _dm = '', _dy = '';
  String? _notice, _message;
  Map<String, String> _errors = {};
  ItemFailure _failure = ItemFailure.none;

  String _was = ''; // the form as it is saved
  String _now() => [_gender, _dd, _dm, _dy, _city.text, _state.text, _home.text, for (final l in _langs) '${l.name.text} ${l.read} ${l.write} ${l.speak}'].join('\u0001');

  @override
  void dispose() {
    for (final x in [_city, _state, _home]) {
      x.dispose();
    }
    for (final l in _langs) {
      l.name.dispose();
    }
    super.dispose();
  }

  /// Fill the form once, from what DOS Club has. As on the web, a student with no languages starts with English.
  void _fill(PersonalData d) {
    _ready = true;
    _gender = d.gender ?? '';
    final dob = d.dateOfBirth;
    _dd = dob?.substring(8, 10) ?? '';
    _dm = dob?.substring(5, 7) ?? '';
    _dy = dob?.substring(0, 4) ?? '';
    _city.text = d.city ?? '';
    _state.text = d.state ?? '';
    _home.text = d.hometown ?? '';
    final rows = d.languages.isEmpty ? const [LanguageEntry(name: 'English', read: true, write: true, speak: true)] : d.languages;
    _langs.addAll([for (final l in rows) _LangRow(l.name, l.read, l.write, l.speak)]);
    _was = _now();
  }

  Future<void> _save() async {
    final dob = dayValue(_dd, _dm, _dy);
    if (dob == null) {
      // TODO(QUESTION) OQ-333: wording mine; the web's date box cannot be half filled.
      setState(() {
        _errors = {'dateOfBirth': 'Choose the day, month and year.'};
        _message = null;
        _failure = ItemFailure.fields;
        _notice = null;
      });
      return;
    }
    setState(() {
      _saving = true;
      _errors = {};
      _message = null;
      _failure = ItemFailure.none;
      _notice = null;
    });
    final input = PersonalInput(
      gender: _gender,
      dateOfBirth: dob,
      city: _city.text.trim(),
      state: _state.text.trim(),
      hometown: _home.text.trim(),
      languages: [for (final l in _langs) if (l.name.text.trim().isNotEmpty) LanguageEntry(name: l.name.text.trim(), read: l.read, write: l.write, speak: l.speak)],
    );
    final r = await ref.read(personalProvider.notifier).save(input);
    if (!mounted) return;
    setState(() {
      _saving = false;
      if (r.ok) {
        _failure = ItemFailure.none;
        _notice = 'Saved. Your personal details are on your profile.';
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
    final data = ref.watch(personalProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(personalProvider.notifier).refresh) : const LoadingScreen();
    } else {
      if (!_ready) _fill(d);
      body = RefreshIndicator(
        onRefresh: ref.read(personalProvider.notifier).refresh,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Personal details', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            Padding(padding: const EdgeInsets.only(top: 4), child: Text('Name, contact, location', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
            const SizedBox(height: pageGap),
            if (_notice != null) SavedNotice(_notice!),
            _form(c, d),
          ]),
        ),
      );
    }
    final banner = failureBanner(_failure, message: _message, what: 'Not saved', done: 'saved');
    return LeaveGuard(
      watch: [_city, _state, _home, for (final l in _langs) l.name],
      dirty: () => _ready && _now() != _was,
      onLeave: widget.onBack,
      builder: (context, back) => Scaffold(backgroundColor: c.bg, body: SafeArea(child: Column(children: [
        OneTopBar(title: 'Personal details', onBack: back),
        Expanded(child: body),
        if (d != null) SaveBar(children: [if (banner != null) ...[banner, const SizedBox(height: 12)], OneButton(_saving ? 'Saving' : 'Save personal details', kind: OneButtonKind.primary, onPressed: _saving ? null : _save)]),
      ]))),
    );
  }

  Widget _text(String label, TextEditingController ctl, String key) => Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: OneField(label: label, error: _errors[key], child: OneInput(controller: ctl, invalid: _errors.containsKey(key), semanticsLabel: label)),
      );

  Widget _form(OneColors c, PersonalData d) {
    final now = DateTime.now().year;
    final langError = _errors.entries.where((e) => e.key.startsWith('languages')).map((e) => e.value).firstOrNull;
    return OneCard(
      padding: 18,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        for (final r in d.records)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              SizedBox(width: 96, child: Text(r.label, style: TextStyle(fontSize: 13.5, color: c.muted))),
              Expanded(child: Text(r.value, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600))),
            ]),
          ),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: Text("These come from DOS Club's records. Ask your coordinator to correct them.", style: TextStyle(fontSize: 12.5, color: c.muted))),
        Padding(
          padding: const EdgeInsets.only(bottom: 16),
          child: OneField(label: 'Gender', error: _errors['gender'], child: OneSelect<String>(value: _gender, options: ['', for (final g in d.genders) g.value], labelOf: d.genderLabel, onChanged: (v) => setState(() => _gender = v))),
        ),
        Padding(
          padding: const EdgeInsets.only(bottom: 16),
          child: DatePick(label: 'Date of birth', day: _dd, month: _dm, year: _dy, error: _errors['dateOfBirth'], yearList: [for (var y = now - 10; y >= now - 60; y--) '$y'], onChanged: (dd, m, y) => setState(() {
            _dd = dd;
            _dm = m;
            _dy = y;
          })),
        ),
        _text('Current city', _city, 'city'),
        _text('State', _state, 'state'),
        _text('Hometown', _home, 'hometown'),
        const MonoLabel('Languages you know'),
        const SizedBox(height: 8),
        for (var i = 0; i < _langs.length; i++) _langRow(c, i),
        if (langError != null) Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(langError, style: TextStyle(fontSize: 12.5, color: c.red))),
        if (_langs.length >= 10)
          Padding(padding: const EdgeInsets.only(bottom: 16), child: Text('You can add up to 10 here. Remove one first.', style: TextStyle(fontSize: 12.5, color: c.muted)))
        else
          Padding(padding: const EdgeInsets.only(bottom: 16), child: OneButton('Add language', onPressed: () => setState(() => _langs.add(_LangRow('', true, false, true))))),
      ]),
    );
  }

  Widget _langRow(OneColors c, int i) {
    final l = _langs[i];
    final bad = _errors.keys.any((k) => k.startsWith('languages.$i'));
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        OneInput(controller: l.name, invalid: bad, semanticsLabel: 'Language ${i + 1}'),
        const SizedBox(height: 8),
        Row(children: [
          Expanded(child: OneCheck(value: l.read, onChanged: (v) => setState(() => l.read = v), label: 'Read')),
          Expanded(child: OneCheck(value: l.write, onChanged: (v) => setState(() => l.write = v), label: 'Write')),
          Expanded(child: OneCheck(value: l.speak, onChanged: (v) => setState(() => l.speak = v), label: 'Speak')),
          GestureDetector(
            onTap: () => setState(() => _langs.removeAt(i).name.dispose()),
            child: Semantics(label: 'Remove language ${l.name.text.isEmpty ? i + 1 : l.name.text}', child: Text('Remove', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.red))),
          ),
        ]),
      ]),
    );
  }
}
