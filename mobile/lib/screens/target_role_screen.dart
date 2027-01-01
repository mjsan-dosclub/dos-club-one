import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/target_role_controller.dart';
import '../skills/tools_models.dart' show ItemFailure;
import 'loading_screen.dart';

/// Target role, chosen on the phone (DC-325, OQ-339). No board draws it: the search with job words, the single pick and the clearing are the web's Career plan, in the app's style.
class TargetRoleScreen extends ConsumerStatefulWidget {
  const TargetRoleScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  ConsumerState<TargetRoleScreen> createState() => _TargetRoleScreenState();
}

class _TargetRoleScreenState extends ConsumerState<TargetRoleScreen> {
  final _search = TextEditingController();
  Timer? _wait;
  String? _picked, _notice, _message;
  bool _saving = false, _searchFailed = false;
  ItemFailure _failure = ItemFailure.none;

  @override
  void initState() {
    super.initState();
    _search.addListener(_onTyped);
  }

  @override
  void dispose() {
    _wait?.cancel();
    _search.dispose();
    super.dispose();
  }

  String _last = '';
  void _onTyped() {
    final q = _search.text;
    if (q == _last) return;
    _last = q;
    _wait?.cancel();
    _wait = Timer(const Duration(milliseconds: 350), () async {
      final ok = await ref.read(targetRoleProvider.notifier).search(q.trim());
      if (mounted) setState(() => _searchFailed = !ok);
    });
  }

  Future<void> _save(String? roleId, String name) async {
    setState(() {
      _saving = true;
      _message = null;
      _failure = ItemFailure.none;
      _notice = null;
    });
    final r = await ref.read(targetRoleProvider.notifier).save(roleId);
    if (!mounted) return;
    setState(() {
      _saving = false;
      if (r.ok) {
        _picked = null;
        _notice = roleId == null ? 'Saved. You have no target role now.' : 'Saved. Your target role is $name.';
      } else {
        _message = r.message;
        _failure = r.failure == ItemFailure.none ? ItemFailure.unreachable : r.failure;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final data = ref.watch(targetRoleProvider);
    final d = data.value;
    final Widget body;
    Widget? saveBar; // pinned under the list, so it is never hunted for (DC-375)
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(targetRoleProvider.notifier).refresh) : const LoadingScreen();
    } else {
      final pickedRole = d.roles.where((r) => r.id == _picked).firstOrNull;
      final canSave = pickedRole != null && pickedRole.id != d.current?.id && !_saving;
      final banner = failureBanner(_failure, message: _message, what: 'Not saved', done: 'saved');
      saveBar = SaveBar(children: [
        if (banner != null) ...[banner, const SizedBox(height: 12)],
        OneButton(_saving ? 'Saving' : 'Save role', kind: OneButtonKind.primary, onPressed: canSave ? () => _save(pickedRole.id, pickedRole.name) : null),
      ]);
      body = SingleChildScrollView(
        padding: const EdgeInsets.all(pagePadding),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Target role', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
          Padding(padding: const EdgeInsets.only(top: 4), child: Text("The job you're aiming for", style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
          const SizedBox(height: pageGap),
          if (_notice != null) SavedNotice(_notice!),
          OneCard(
            padding: 18,
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const MonoLabel('Your target role'),
              Padding(padding: const EdgeInsets.only(top: 6), child: Text(d.current?.name ?? 'No target role yet', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w600))),
              if (d.current != null)
                GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: _saving ? null : () => _save(null, ''),
                  child: Padding(padding: const EdgeInsets.only(top: 12), child: Text('Clear target role', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.blue))),
                ),
            ]),
          ),
          const SizedBox(height: pageGap),
          OneCard(
            padding: 18,
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              OneField(
                label: 'Find a role',
                hint: 'Search with job words, e.g. developer, tester, data, cloud. Pick one.',
                child: OneInput(controller: _search, placeholder: 'e.g. developer, tester', semanticsLabel: 'Find a role'),
              ),
              const SizedBox(height: 4),
              if (_searchFailed) Padding(padding: const EdgeInsets.only(bottom: 12), child: Text('Could not search just now. Check your connection and type again. The list below is from your last search.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.red))),
              if (d.roles.isEmpty)
                Padding(padding: const EdgeInsets.symmetric(vertical: 12), child: Text('No role matches "${d.query}". Try another job word, for example developer or tester.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)))
              else
                for (final r in d.roles)
                  GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: _saving ? null : () => setState(() => _picked = r.id),
                    child: Container(
                      key: r.id == _picked ? const ValueKey('role-chosen') : null,
                      padding: const EdgeInsets.symmetric(vertical: 11, horizontal: 10),
                      decoration: BoxDecoration(color: r.id == _picked ? c.greenWash : null, border: Border(bottom: BorderSide(color: c.border))),
                      child: Row(children: [
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(r.name, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
                            Text(r.category, style: TextStyle(fontSize: 12.5, color: c.muted)),
                          ]),
                        ),
                        if (r.id == _picked) ...[Icon(Icons.check_circle, size: 18, color: c.green), const SizedBox(width: 6)],
                        if (r.id == _picked) Text('Chosen', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: c.green)) else if (r.id == d.current?.id) Text('Now', style: TextStyle(fontSize: 13, color: c.muted)),
                      ]),
                    ),
                  ),
            ]),
          ),
        ]),
      );
    }
    return Scaffold(backgroundColor: c.bg, body: SafeArea(child: Column(children: [OneTopBar(title: 'Target role', onBack: widget.onBack), Expanded(child: body), ?saveBar])));
  }
}
