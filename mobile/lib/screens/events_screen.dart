import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/format.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../events/events_controller.dart';
import '../events/events_models.dart';
import 'loading_screen.dart';

String epLabel(int? n, String? title) => 'EP ${n ?? '–'} · ${title ?? 'Untitled'}';

/// The status chip, worded as the web Events page words it.
Widget statusPill(String status, double minutes) {
  final m = minutes.round();
  return switch (status) {
    'registered' => const OnePill('Registered', tone: PillTone.green),
    'present' => OnePill('Present · $m min', tone: PillTone.green),
    'partial' => OnePill('Partial · $m min', tone: PillTone.amber),
    'absent' => const OnePill('Absent'),
    _ => const OnePill('Pending'),
  };
}

/// Board M09 (Events): the sessions the student is invited to, newest first.
class EventsTab extends ConsumerWidget {
  const EventsTab({super.key, required this.onOpen});
  final void Function(int id) onOpen;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final events = ref.watch(eventsProvider);
    final rows = events.value;
    if (rows == null) {
      return events.hasError ? LoadingScreen(offline: true, onRetry: ref.read(eventsProvider.notifier).refresh) : const LoadingScreen();
    }
    return Column(children: [
      Container(
        height: 56,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        decoration: BoxDecoration(color: c.card, border: Border(bottom: BorderSide(color: c.border))),
        child: const Row(children: [BrandLogo(height: 37), Spacer(), OneBell()]),
      ),
      Expanded(
        child: RefreshIndicator(
          onRefresh: ref.read(eventsProvider.notifier).refresh,
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(pagePadding),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Events', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
              const SizedBox(height: 4),
              Text('Sessions you are invited to.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
              const SizedBox(height: pageGap),
              if (rows.isEmpty)
                OneCard(child: Text('No sessions yet. New Friday sessions appear here.', style: TextStyle(fontSize: 14, height: 1.5, color: c.muted)))
              else
                for (final r in rows) ...[_EventCard(r, onTap: () => onOpen(r.id)), const SizedBox(height: pageGap)],
              if (rows.isEmpty) const SizedBox(height: pageGap),
              const InfoBanner(
                title: 'How attendance is counted',
                body: '40 minutes or more: Present and a certificate. 30 to 39: Present. 10 to 29: Partial. Under 10: Absent. Pending means Zoom has not sent its report yet.',
              ),
            ]),
          ),
        ),
      ),
    ]);
  }
}

class _EventCard extends StatelessWidget {
  const _EventCard(this.r, {required this.onTap});
  final EventRow r;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final muted = TextStyle(fontSize: 13, color: c.muted);
    final Widget line = switch (r.certificate) {
      'download' => Text('Download certificate', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: c.blue)),
      'eligible' => Text('Not issued yet', style: muted),
      'needs_40' => Text('Needs 40 min', style: muted),
      'waiting' => Text('Waiting for Zoom report', style: muted),
      'none_under_40' => Text('No certificate under 40 min', style: muted),
      _ => Text(r.upcoming ? 'Certificate: none yet' : '—', style: muted),
    };
    // The board shows only sessions the student is registered for. A session still open for registration says so in the web's words.
    final showPill = r.registered || !r.upcoming;
    return Semantics(
      button: true,
      label: epLabel(r.episode, r.title),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(epLabel(r.episode, r.title), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, height: 1.3)),
                  const SizedBox(height: 2),
                  Text(dayWeekShort(r.date), style: muted),
                ]),
              ),
              const SizedBox(width: 10),
              if (showPill) statusPill(r.status, r.minutes),
            ]),
            const SizedBox(height: 10),
            if (!showPill) Text(r.canRegister ? 'Register' : 'Closed', style: r.canRegister ? TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: c.blue) : muted) else line,
          ]),
        ),
      ),
    );
  }
}
