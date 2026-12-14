import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/fields.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/tools_controller.dart';
import '../skills/tools_models.dart';
import 'loading_screen.dart';

/// Key skills and tools, edited on the phone (DC-312, OQ-333). No board draws it: the fields, limit, wording and list lines are the web's "Key skills & tools", in the app's field style (M03, M30).
class ToolsScreen extends ConsumerStatefulWidget {
  const ToolsScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  ConsumerState<ToolsScreen> createState() => _ToolsScreenState();
}

class _ToolsScreenState extends ConsumerState<ToolsScreen> {
  final _name = TextEditingController();
  final _version = TextEditingController();
  final _months = TextEditingController();
  final _year = TextEditingController();
  bool _formOpen = false, _saving = false, _confirmDelete = false, _deleting = false;
  ItemFailure _failure = ItemFailure.none;
  String? _notice; // what just happened, shown on the list after a change
  String? _editingId;
  Map<String, String> _errors = {};
  String? _message;

  @override
  void dispose() {
    for (final x in [_name, _version, _months, _year]) {
      x.dispose();
    }
    super.dispose();
  }

  void _open([ToolItem? t]) {
    setState(() {
      _formOpen = true;
      _editingId = t?.id;
      _name.text = t?.name ?? '';
      _version.text = t?.version ?? '';
      _months.text = t == null ? '' : '${t.experienceMonths}';
      _year.text = t?.lastUsedYear?.toString() ?? '';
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
    final name = _name.text.trim();
    setState(() {
      _saving = true;
      _deleting = false;
      _errors = {};
      _message = null;
      _failure = ItemFailure.none;
    });
    final r = await ref.read(toolsProvider.notifier).save(id: _editingId, input: ToolInput(name: name, version: _version.text.trim(), experienceMonths: _months.text.trim(), lastUsedYear: _year.text.trim()));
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
    _finish(await ref.read(toolsProvider.notifier).delete(_editingId!), done: 'Deleted. $name is removed from your profile.');
  }

  /// What went wrong, why, and what the student can do (the same four causes as on Save changes in My profile).
  Widget? _failureBanner() {
    final what = _deleting ? 'Not deleted' : 'Not saved';
    return switch (_failure) {
      ItemFailure.none => null,
      ItemFailure.fields => const InfoBanner(danger: true, title: 'Not saved', body: 'Some details need fixing. Check the fields marked in red, then save again. Nothing was changed.'),
      ItemFailure.refused => InfoBanner(danger: true, title: what, body: '${_message ?? 'The server did not accept it.'} Nothing was changed.'),
      ItemFailure.session => InfoBanner(danger: true, title: 'Your session ended', body: 'Nothing was ${_deleting ? 'deleted' : 'saved'}. Sign in again, then try once more.'),
      ItemFailure.server => InfoBanner(danger: true, title: what, body: 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      ItemFailure.unreachable => InfoBanner(danger: true, title: what, body: 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    };
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final data = ref.watch(toolsProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(toolsProvider.notifier).refresh) : const LoadingScreen();
    } else {
      body = RefreshIndicator(
        onRefresh: ref.read(toolsProvider.notifier).refresh,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Key skills & tools', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            Padding(padding: const EdgeInsets.only(top: 4), child: Text('Languages, frameworks and tools', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
            const SizedBox(height: pageGap),
            if (_formOpen) _form(c, d) else ...[
              if (_notice != null) ...[InfoBanner(title: 'Done', body: _notice!), const SizedBox(height: pageGap)],
              OneCard(
                child: d.items.isEmpty
                    ? Text("Add languages, frameworks and tools you've used, e.g. Python, React, Git, AWS, Figma.", style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))
                    : Column(children: [
                        for (var i = 0; i < d.items.length; i++)
                          GestureDetector(
                            behavior: HitTestBehavior.opaque,
                            onTap: () => _open(d.items[i]),
                            child: Container(
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              decoration: BoxDecoration(border: i == d.items.length - 1 ? null : Border(bottom: BorderSide(color: c.border))),
                              child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                                Expanded(
                                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                    Text.rich(TextSpan(children: [
                                      TextSpan(text: d.items[i].name, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600)),
                                      if (d.items[i].version != null) TextSpan(text: '  v${d.items[i].version}', style: TextStyle(fontSize: 12.5, color: c.muted)),
                                    ])),
                                    Text(d.items[i].line, style: TextStyle(fontSize: 12.5, color: c.muted)),
                                  ]),
                                ),
                                Text('Edit', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.blue)),
                              ]),
                            ),
                          ),
                      ]),
              ),
              const SizedBox(height: pageGap),
              if (d.items.length >= d.max)
                Text('You can add up to ${d.max} here. Remove one first.', style: TextStyle(fontSize: 12.5, color: c.muted))
              else
                OneButton('Add skill / tool', kind: OneButtonKind.primary, onPressed: _open),
            ],
          ]),
        ),
      );
    }
    return Scaffold(
      backgroundColor: c.bg,
      body: SafeArea(child: Column(children: [OneTopBar(title: 'Key skills & tools', onBack: widget.onBack), Expanded(child: body)])),
    );
  }

  Widget _form(OneColors c, ToolList d) => OneCard(
        padding: 18,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          MonoLabel(_editingId == null ? 'Add skill / tool' : 'Edit skill / tool'),
          const SizedBox(height: 12),
          OneField(label: 'Skill / tool', required: true, error: _errors['name'], child: OneInput(controller: _name, invalid: _errors.containsKey('name'), placeholder: 'e.g. Python', semanticsLabel: 'Skill or tool')),
          const SizedBox(height: 16),
          OneField(label: 'Version (optional)', error: _errors['version'], child: OneInput(controller: _version, invalid: _errors.containsKey('version'), placeholder: 'e.g. 3.12', semanticsLabel: 'Version')),
          const SizedBox(height: 16),
          OneField(label: 'Experience (months)', error: _errors['experienceMonths'], child: OneInput(controller: _months, keyboardType: TextInputType.number, digitsOnly: true, maxLength: 3, invalid: _errors.containsKey('experienceMonths'), semanticsLabel: 'Experience in months')),
          const SizedBox(height: 16),
          OneField(label: 'Last used (year)', error: _errors['lastUsedYear'], child: OneInput(controller: _year, keyboardType: TextInputType.number, digitsOnly: true, maxLength: 4, invalid: _errors.containsKey('lastUsedYear'), semanticsLabel: 'Last used year')),
          const SizedBox(height: 16),
          OneButton(_saving ? 'Saving' : 'Save', kind: OneButtonKind.primary, onPressed: _saving ? null : _save),
          const SizedBox(height: 10),
          OneButton('Cancel', onPressed: _saving ? null : _close),
          if (_editingId != null) ...[
            const SizedBox(height: 16),
            if (!_confirmDelete)
              GestureDetector(onTap: _saving ? null : () => setState(() => _confirmDelete = true), child: Text('Delete this skill / tool', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.red)))
            else ...[
              // TODO(QUESTION) OQ-333: the delete confirmation wording is mine; the web asks in its own dialog.
              InfoBanner(danger: true, title: 'Delete ${_name.text.trim().isEmpty ? 'this skill / tool' : _name.text.trim()}?', body: 'It is removed from your profile.'),
              const SizedBox(height: 10),
              OneButton(_saving ? 'Deleting' : 'Delete', kind: OneButtonKind.primary, onPressed: _saving ? null : _delete),
              const SizedBox(height: 10),
              OneButton('Keep it', onPressed: _saving ? null : () => setState(() => _confirmDelete = false)),
            ],
          ],
          if (_failureBanner() != null) ...[const SizedBox(height: 16), _failureBanner()!],
        ]),
      );
}
