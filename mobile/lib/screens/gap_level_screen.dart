import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/unsaved.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/skills_controller.dart';
import '../skills/skills_models.dart';
import '../skills/tools_models.dart' show ItemFailure;

/// Update one skill of the career plan (DC-325, OQ-339): the level the student has today, as on the web's gap row. Saves through the same Skills-with-levels route.
class GapLevelScreen extends ConsumerStatefulWidget {
  const GapLevelScreen({super.key, required this.gap, required this.levels, required this.onBack});
  final GapLine gap;
  final List<CareerLevel> levels;
  final VoidCallback onBack;
  @override
  ConsumerState<GapLevelScreen> createState() => _GapLevelScreenState();
}

class _GapLevelScreenState extends ConsumerState<GapLevelScreen> {
  late int _level = widget.gap.youLevel;
  bool _saving = false;
  String? _message;
  ItemFailure _failure = ItemFailure.none;

  String _name(int n) => n == 0 ? 'None yet' : widget.levels.firstWhere((l) => l.n == n, orElse: () => CareerLevel(n: n, name: 'L$n')).name;

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _message = null;
      _failure = ItemFailure.none;
    });
    final r = await ref.read(skillsProvider.notifier).saveLevel(widget.gap.code, _level);
    if (!mounted) return;
    setState(() {
      _saving = false;
      if (!r.ok) {
        _message = r.message;
        _failure = r.failure == ItemFailure.none ? ItemFailure.unreachable : r.failure;
      }
    });
    // Saved: back to Career plan, which shows the new level and a line saying so (DC-350).
    if (r.ok) {
      ref.read(skillsNoticeProvider.notifier).set('Saved. Your level for ${widget.gap.name} is now ${_name(_level)}.');
      widget.onBack();
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final banner = failureBanner(_failure, message: _message, what: 'Not saved', done: 'saved');
    return LeaveGuard(
      watch: const [],
      dirty: () => _level != widget.gap.youLevel,
      onLeave: widget.onBack,
      builder: (context, back) => Scaffold(
      backgroundColor: c.bg,
      body: SafeArea(
        child: Column(children: [
          OneTopBar(title: 'Update ${widget.gap.name}', onBack: back),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(pagePadding),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Update ${widget.gap.name}', style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
                Padding(padding: const EdgeInsets.only(top: 4), child: Text('The role needs ${widget.gap.needed}. Choose the level you have today.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
                const SizedBox(height: pageGap),
                OneCard(
                  padding: 18,
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    OneField(label: 'Your level', child: OneSelect<int>(value: _level, options: [0, ...widget.levels.map((l) => l.n)], labelOf: _name, onChanged: (v) => setState(() => _level = v))),
                    const SizedBox(height: 16),
                    const SizedBox(height: 10),
                    OneButton('Cancel', onPressed: _saving ? null : widget.onBack),
                  ]),
                ),
              ]),
            ),
          ),
          SaveBar(children: [if (banner != null) ...[banner, const SizedBox(height: 12)], OneButton(_saving ? 'Saving' : 'Save level', kind: OneButtonKind.primary, onPressed: _saving ? null : _save)]),
        ]),
      ),
      ),
    );
  }
}
