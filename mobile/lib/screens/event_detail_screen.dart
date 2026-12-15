import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/format.dart';
import '../core/icons.dart';
import '../core/links.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../events/events_controller.dart';
import '../events/events_models.dart';
import 'events_screen.dart';
import 'loading_screen.dart';

/// Board M10 (Event detail). Shown inside the signed-in shell so the bottom bar stays.
class EventDetailScreen extends ConsumerWidget {
  const EventDetailScreen({super.key, required this.id, required this.onBack, required this.onCertificates});
  final int id;
  final VoidCallback onBack;
  final VoidCallback onCertificates; // Download certificate opens board M11

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final detail = ref.watch(eventDetailProvider(id));
    Widget body;
    if (detail.hasError && !detail.hasValue) {
      body = LoadingScreen(offline: true, onRetry: () async => ref.invalidate(eventDetailProvider(id)));
    } else if (!detail.hasValue) {
      body = const LoadingScreen();
    } else if (detail.value == null) {
      body = Padding(padding: const EdgeInsets.all(pagePadding), child: Text('This session is not available.', style: TextStyle(fontSize: 14, color: c.muted)));
    } else {
      body = RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(eventDetailProvider(id));
          try {
            await ref.read(eventDetailProvider(id).future);
          } on Object {
            // a failed refresh keeps what is on screen
          }
        },
        child: SingleChildScrollView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.all(pagePadding), child: _Body(detail.value!, onCertificates: onCertificates)),
      );
    }
    return Column(children: [
      OneTopBar(title: 'Event', onBack: onBack, trailing: const OneBell()),
      Expanded(child: body),
    ]);
  }
}

class _Body extends ConsumerStatefulWidget {
  const _Body(this.d, {required this.onCertificates});
  final EventDetail d;
  final VoidCallback onCertificates;
  @override
  ConsumerState<_Body> createState() => _BodyState();
}

class _BodyState extends ConsumerState<_Body> {
  bool _busy = false;
  bool _failed = false;

  Future<void> _register() async {
    setState(() {
      _busy = true;
      _failed = false;
    });
    final ok = await registerForEvent(ref, widget.d.id);
    if (mounted) {
      setState(() {
        _busy = false;
        _failed = !ok;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final d = widget.d;
    final mode = d.mode == null || d.mode!.isEmpty ? '' : (d.mode == 'Online' ? ' · Zoom' : ' · ${d.mode}');
    const h2 = TextStyle(fontSize: 17, fontWeight: FontWeight.w600);
    final a = d.attendance;
    final l = d.lounge;
    final recap = (d.recap ?? '').trim();

    Widget linkRow(OneIconShape icon, String title, String url, {bool last = false}) => InkWell(
          onTap: () => ref.read(linkOpenerProvider)(Uri.parse(url)),
          child: Container(
            constraints: const BoxConstraints(minHeight: 44),
            padding: const EdgeInsets.symmetric(vertical: 13),
            decoration: BoxDecoration(border: last ? null : Border(bottom: BorderSide(color: c.border))),
            child: Row(children: [
              Container(width: 38, height: 38, decoration: BoxDecoration(color: c.greenWash, borderRadius: BorderRadius.circular(12)), child: Center(child: OneIcon(icon, size: 20, color: c.green))),
              const SizedBox(width: 14),
              Expanded(child: Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500))),
              OneIcon(OneIconShape.chevron, size: 22, color: c.muted),
            ]),
          ),
        );

    final items = <(OneIconShape, String, String)>[
      if (l?.recordingUrl != null) (OneIconShape.download, 'Recording', l!.recordingUrl!),
      if (l != null) for (final m in l.materials) (OneIconShape.link, m.title, m.url),
    ];
    final links = [for (final (i, it) in items.indexed) linkRow(it.$1, it.$2, it.$3, last: i == items.length - 1)];

    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(epLabel(d.episode, d.title), style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w600, letterSpacing: -0.48, height: 1.2)),
      const SizedBox(height: 4),
      Text('${dayWeekLong(d.date)}$mode', style: TextStyle(fontSize: 13.5, color: c.muted)),
      const SizedBox(height: pageGap),
      if (d.upcoming) ...[
        OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            if (d.registered)
              const Align(alignment: Alignment.centerLeft, child: OnePill('Registered', tone: PillTone.green))
            else if (d.canRegister) ...[
              OneButton(_busy ? 'Registering…' : 'Register', kind: OneButtonKind.primary, onPressed: _busy ? null : _register),
              if (_failed) Padding(padding: const EdgeInsets.only(top: 8), child: Text('Could not register. Please try again.', style: TextStyle(fontSize: 13, color: c.red))),
            ] else
              Text('Registration for this session is closed.', style: TextStyle(fontSize: 13.5, color: c.muted)),
          ]),
        ),
        const SizedBox(height: pageGap),
      ],
      if (a != null) ...[
        OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const MonoLabel('Your attendance'),
            Padding(
              padding: EdgeInsets.only(top: 8, bottom: a.certificate == 'download' ? 12 : 0),
              child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                Text('${a.minutes.round()} minutes', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w600)),
                switch (a.status) {
                  'present' => const OnePill('Present', tone: PillTone.green),
                  'partial' => const OnePill('Partial', tone: PillTone.amber),
                  'absent' => const OnePill('Absent'),
                  _ => const OnePill('Pending'),
                },
              ]),
            ),
            if (a.certificate == 'download') OneButton('Download certificate', kind: OneButtonKind.primary, onPressed: widget.onCertificates),
          ]),
        ),
        const SizedBox(height: pageGap),
      ],
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Public recap', style: h2),
          const SizedBox(height: 6),
          if (recap.isEmpty)
            Text('The recap will appear here after the session.', style: TextStyle(fontSize: 14, height: 1.55, color: c.muted))
          else
            for (final (i, p) in recap.split(RegExp(r'\n{2,}')).indexed) Padding(padding: EdgeInsets.only(top: i == 0 ? 0 : 8), child: Text(p, style: TextStyle(fontSize: 14, height: 1.55, color: c.muted))),
        ]),
      ),
      if (!d.upcoming) ...[
        const SizedBox(height: pageGap),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
          decoration: BoxDecoration(color: c.card, border: Border.all(color: c.border), borderRadius: BorderRadius.circular(16), boxShadow: oneCardShadow),
          child: l == null
              ? Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    const Text('Attendee lounge', style: h2),
                    const SizedBox(height: 6),
                    Text('The lounge is open to students who were in the session.', style: TextStyle(fontSize: 13.5, color: c.muted)),
                  ]),
                )
              : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [Text('Attendee lounge', style: h2), OnePill('Open to you', tone: PillTone.green)]),
                  Padding(padding: const EdgeInsets.only(top: 4, bottom: 6), child: Text('Open to you · you were present', style: TextStyle(fontSize: 13.5, color: c.muted))),
                  const Padding(padding: EdgeInsets.only(top: 10), child: Text('Speaker notes and takeaways', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600))),
                  Padding(padding: const EdgeInsets.only(bottom: 8), child: Text('Notes shared by the team after the session.', style: TextStyle(fontSize: 13.5, color: c.muted))),
                  if ((l.notes ?? '').trim().isNotEmpty)
                    for (final p in l.notes!.trim().split(RegExp(r'\n{2,}'))) Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(p, style: const TextStyle(fontSize: 14, height: 1.55))),
                  ...links,
                ]),
        ),
      ],
      const SizedBox(height: pageGap),
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const MonoLabel('Speaker'),
          const SizedBox(height: 10),
          Row(children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: c.blueWash, shape: BoxShape.circle),
              child: Text(_initials(d.speakerName), style: TextStyle(color: c.blue, fontWeight: FontWeight.w700)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(d.speakerName ?? 'To be announced', style: const TextStyle(fontWeight: FontWeight.w600)),
                if ((d.speakerDesignation ?? '').isNotEmpty) Text(d.speakerDesignation!, style: TextStyle(fontSize: 13, color: c.muted)),
              ]),
            ),
          ]),
        ]),
      ),
    ]);
  }

  String _initials(String? name) => (name ?? 'T').trim().split(RegExp(r'\s+')).take(2).map((w) => w.isEmpty ? '' : w[0]).join().toUpperCase();
}
