import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/format.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../notifications/notifications_controller.dart';
import '../notifications/notifications_models.dart';
import 'loading_screen.dart';

// How we reach you: the web page's rows (the server has no setting behind them, so fixed badges, OQ-301).
const _reach = [
  ('Session reminder, 1 day before', 'Email'),
  ('Join link, 1 hour before', 'Email'),
  ('Certificate ready', 'Email'),
  ('Chapter ending, 7 days before', 'Email'),
  ('Security alerts', 'Always on'),
];

/// Board M13 (Notifications). The same open notes as the web page, with its Clear all (OQ-302).
class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key, required this.onBack});
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final data = ref.watch(notificationsProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(notificationsProvider.notifier).refresh) : const LoadingScreen();
    } else {
      body = RefreshIndicator(
        onRefresh: ref.read(notificationsProvider.notifier).refresh,
        child: SingleChildScrollView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.all(pagePadding), child: _Body(d)),
      );
    }
    return Column(children: [
      OneTopBar(title: 'Notifications', onBack: onBack),
      Expanded(child: body),
    ]);
  }
}

class _Body extends ConsumerStatefulWidget {
  const _Body(this.d);
  final NotesData d;
  @override
  ConsumerState<_Body> createState() => _BodyState();
}

class _BodyState extends ConsumerState<_Body> {
  bool _failed = false;

  Future<void> _clear() async {
    final ok = await ref.read(notificationsProvider.notifier).clearAll();
    if (mounted) setState(() => _failed = !ok);
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final d = widget.d;
    final now = DateTime.now();
    final card = BoxDecoration(color: c.card, border: Border.all(color: c.border), borderRadius: BorderRadius.circular(16), boxShadow: const [BoxShadow(color: Color(0x0D10222B), blurRadius: 24, offset: Offset(0, 8))]);

    Widget line({required Widget child, required bool last}) => Container(
          padding: const EdgeInsets.symmetric(vertical: 14),
          decoration: BoxDecoration(border: last ? null : Border(bottom: BorderSide(color: c.border))),
          child: child,
        );

    Widget note(NoteItem n, bool last) => line(
          last: last,
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Padding(padding: const EdgeInsets.only(top: 6), child: Container(width: 9, height: 9, decoration: BoxDecoration(color: c.greenFill, shape: BoxShape.circle))),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(n.title, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600, height: 1.3)),
                Padding(padding: const EdgeInsets.only(top: 2), child: Text(n.body, style: TextStyle(fontSize: 13, height: 1.5, color: c.muted))),
              ]),
            ),
            const SizedBox(width: 12),
            Text(agoShort(n.createdAt, now), style: TextStyle(fontSize: 12, color: c.muted)),
          ]),
        );

    Widget reach(String title, String how, bool last) => line(
          last: last,
          child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, crossAxisAlignment: CrossAxisAlignment.center, children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(title, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w500)),
                if (how == 'Always on') Padding(padding: const EdgeInsets.only(top: 2), child: Text('Alerts that protect your account cannot be turned off.', style: TextStyle(fontSize: 12.5, height: 1.4, color: c.muted))),
              ]),
            ),
            const SizedBox(width: 14),
            OnePill(how, tone: how == 'Always on' ? PillTone.blue : PillTone.green),
          ]),
        );

    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Notifications', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            Padding(padding: const EdgeInsets.only(top: 4), child: Text('Everything that needs your attention.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
          ]),
        ),
        if (d.items.isNotEmpty)
          Semantics(
            button: true,
            child: GestureDetector(onTap: _clear, behavior: HitTestBehavior.opaque, child: Padding(padding: const EdgeInsets.fromLTRB(12, 8, 0, 8), child: Text('Clear all', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.blue)))),
          ),
      ]),
      if (_failed) Padding(padding: const EdgeInsets.only(top: 8), child: Text('We could not clear them. Please try again.', style: TextStyle(fontSize: 12.5, color: c.red))),
      const SizedBox(height: pageGap),
      Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
        decoration: card,
        child: d.items.isEmpty
            ? Padding(padding: const EdgeInsets.symmetric(vertical: 14), child: Text('You are all caught up. New roles, skills and session notes appear here.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)))
            : Column(children: [for (var i = 0; i < d.items.length; i++) note(d.items[i], i == d.items.length - 1)]),
      ),
      const SizedBox(height: 20),
      const Text('How we reach you', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
      const SizedBox(height: 14),
      Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
        decoration: card,
        child: Column(children: [for (var i = 0; i < _reach.length; i++) reach(_reach[i].$1, _reach[i].$2, i == _reach.length - 1)]),
      ),
    ]);
  }
}
