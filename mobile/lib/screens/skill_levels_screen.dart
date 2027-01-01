import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/unsaved.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/skill_levels_controller.dart';
import '../skills/skill_levels_models.dart';
import '../skills/tools_models.dart' show ItemFailure, ItemSaveResult;
import 'loading_screen.dart';

/// Skills with levels, set by the student on the phone (DC-313, OQ-333, OQ-334). No board draws it: the levels and the wording are the web's Career plan, in the app's field style.
/// A verified level (set by DOS Club) is shown with a check and is never changed here.
class SkillLevelsScreen extends ConsumerStatefulWidget {
  const SkillLevelsScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  ConsumerState<SkillLevelsScreen> createState() => _SkillLevelsScreenState();
}

class _SkillLevelsScreenState extends ConsumerState<SkillLevelsScreen> {
  final _search = TextEditingController();
  bool _formOpen = false, _saving = false;
  String? _code, _name; // the skill being edited or chosen to add
  bool _adding = false;
  int _level = 1, _wasLevel = 1;
  ItemFailure _failure = ItemFailure.none;
  String? _message, _notice;

  @override
  void initState() {
    super.initState();
    _search.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  void _edit(MySkill s) => setState(() {
        _formOpen = true;
        _adding = false;
        _code = s.code;
        _name = s.name;
        _level = s.self;
        _wasLevel = s.self;
        _failure = ItemFailure.none;
        _notice = null;
      });

  void _add() => setState(() {
        _formOpen = true;
        _adding = true;
        _code = null;
        _name = null;
        _level = 1;
        _search.clear();
        _failure = ItemFailure.none;
        _notice = null;
      });

  void _close() => setState(() => _formOpen = false);

  Future<void> _save() async {
    final name = _name!;
    setState(() {
      _saving = true;
      _failure = ItemFailure.none;
      _message = null;
    });
    final ItemSaveResult r = await ref.read(skillLevelsProvider.notifier).save(_code!, _level);
    if (!mounted) return;
    setState(() {
      _saving = false;
      if (r.ok) {
        _formOpen = false;
        _notice = _level == 0 ? 'Saved. $name is set to None yet.' : 'Saved. Your level for $name is on your profile.';
      } else {
        _message = r.message;
        _failure = r.failure == ItemFailure.none ? ItemFailure.unreachable : r.failure;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final data = ref.watch(skillLevelsProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(skillLevelsProvider.notifier).refresh) : const LoadingScreen();
    } else {
      body = RefreshIndicator(
        onRefresh: ref.read(skillLevelsProvider.notifier).refresh,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Skill levels', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            Padding(padding: const EdgeInsets.only(top: 4), child: Text('Choose the level you have today', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
            const SizedBox(height: pageGap),
            if (_formOpen) _form(c, d) else ...[
              if (_notice != null) SavedNotice(_notice!),
              OneCard(
                child: d.skills.isEmpty
                    ? Text('You have not rated any skills yet. Add one and choose your level.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))
                    : Column(children: [
                        for (var i = 0; i < d.skills.length; i++)
                          GestureDetector(
                            behavior: HitTestBehavior.opaque,
                            onTap: () => _edit(d.skills[i]),
                            child: Container(
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              decoration: BoxDecoration(border: i == d.skills.length - 1 ? null : Border(bottom: BorderSide(color: c.border))),
                              child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                                Expanded(
                                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                    Text(d.skills[i].name, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600)),
                                    Text(
                                      d.skills[i].verified != null ? 'Verified: ${d.levelName(d.skills[i].verified!)} ✓ · You: ${d.skills[i].self > 0 ? d.levelName(d.skills[i].self) : 'None yet'}' : 'You: ${d.skills[i].self > 0 ? d.levelName(d.skills[i].self) : 'None yet'}',
                                      style: TextStyle(fontSize: 12.5, color: c.muted),
                                    ),
                                  ]),
                                ),
                                Text('Edit', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.blue)),
                              ]),
                            ),
                          ),
                      ]),
              ),
              const SizedBox(height: pageGap),
              OneButton('Add skill', kind: OneButtonKind.primary, onPressed: _add),
            ],
          ]),
        ),
      );
    }
    final banner = failureBanner(_failure, message: _message);
    return LeaveGuard(
      watch: const [],
      dirty: () => _formOpen && (_adding ? _code != null : _level != _wasLevel),
      onLeave: widget.onBack,
      builder: (context, back) => Scaffold(backgroundColor: c.bg, body: SafeArea(child: Column(children: [
        OneTopBar(title: 'Skill levels', onBack: back),
        Expanded(child: body),
        if (_formOpen && d != null && !(_adding && _code == null)) SaveBar(children: [if (banner != null) ...[banner, const SizedBox(height: 12)], OneButton(_saving ? 'Saving' : 'Save level', kind: OneButtonKind.primary, onPressed: _saving ? null : _save)]),
      ]))),
    );
  }

  Widget _form(OneColors c, SkillLevelsData d) {
    final have = {for (final s in d.skills) s.code};
    final q = _search.text.trim().toLowerCase();
    final matches = q.isEmpty ? <CatalogSkill>[] : d.catalog.where((s) => !have.contains(s.code) && (s.name.toLowerCase().contains(q) || s.code.toLowerCase() == q)).take(8).toList();
    return OneCard(
      padding: 18,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        MonoLabel(_adding ? 'Add skill' : 'Update skill'),
        const SizedBox(height: 12),
        if (_adding && _code == null) ...[
          OneField(label: 'Skill', required: true, child: OneInput(controller: _search, placeholder: 'Search, e.g. Python', semanticsLabel: 'Search skills')),
          const SizedBox(height: 8),
          if (q.isNotEmpty && matches.isEmpty) Text('No skill matches "${_search.text.trim()}". Try another word.', style: TextStyle(fontSize: 13, color: c.muted)),
          for (final m in matches)
            GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: () => setState(() {
                _code = m.code;
                _name = m.name;
              }),
              child: Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Text.rich(TextSpan(children: [TextSpan(text: m.name, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600)), TextSpan(text: '  ${m.category}', style: TextStyle(fontSize: 12.5, color: c.muted))]))),
            ),
        ] else ...[
          Text(_name ?? '', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
          const SizedBox(height: 12),
          OneField(
            label: 'Your level',
            child: OneSelect<int>(value: _level, options: [0, ...d.levels.map((l) => l.n)], labelOf: d.levelName, onChanged: (v) => setState(() => _level = v)),
          ),
          const SizedBox(height: 16),
        ],
        OneButton('Cancel', onPressed: _saving ? null : _close),
      ]),
    );
  }
}
