import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../community/community_controller.dart';
import '../community/community_models.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import 'loading_screen.dart';

/// Board M12 (Tips and hall of fame). The same data as the web page (DC-297).
class CommunityScreen extends ConsumerWidget {
  const CommunityScreen({super.key, required this.onBack});
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final data = ref.watch(communityProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(communityProvider.notifier).refresh) : const LoadingScreen();
    } else {
      body = RefreshIndicator(
        onRefresh: ref.read(communityProvider.notifier).refresh,
        child: SingleChildScrollView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.all(pagePadding), child: _Body(d)),
      );
    }
    return Column(children: [
      OneTopBar(title: 'Tips and hall of fame', onBack: onBack, trailing: const OneBell()),
      Expanded(child: body),
    ]);
  }
}

class _Body extends StatelessWidget {
  const _Body(this.d);
  final CommunityData d;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    Widget gap() => const SizedBox(height: pageGap);

    Widget tip(CommunityTip t) => OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(t.text, style: const TextStyle(fontSize: 15, height: 1.5)),
            if (t.episode != null) Padding(padding: const EdgeInsets.only(top: 8), child: OnePill('EP ${t.episode}', tone: PillTone.blue)),
          ]),
        );

    Widget award(CommunityAward a) => OneCard(
          padding: 14,
          child: Row(children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: c.greenWash, shape: BoxShape.circle),
              child: Text(a.name.trim().isEmpty ? '' : a.name.trim().substring(0, 1).toUpperCase(), style: TextStyle(fontWeight: FontWeight.w700, color: c.green)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                MonoLabel(a.label),
                Padding(padding: const EdgeInsets.only(top: 2), child: Text(a.name, style: const TextStyle(fontWeight: FontWeight.w600))),
                if (a.college != null && a.college!.isNotEmpty) Text(a.college!, style: TextStyle(fontSize: 13, color: c.muted)),
              ]),
            ),
          ]),
        );

    // TODO(QUESTION) OQ-295: the empty lines are the web page's words; the board shows only filled lists.
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      const Text('Tips and hall of fame', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
      Padding(padding: const EdgeInsets.only(top: 4), child: Text('Short takeaways from episodes, and the people who stood out.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
      gap(),
      if (d.tips.isEmpty) OneCard(child: Text('No tips yet. The team adds a short takeaway after each session.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
      for (final t in d.tips) ...[tip(t), gap()],
      Padding(padding: const EdgeInsets.only(top: 6), child: Text('Hall of fame${d.hallEpisode != null ? ' · EP ${d.hallEpisode}' : ''}', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600))),
      gap(),
      if (d.awards.isEmpty) OneCard(child: Text('No one is featured yet. Awards appear here after a session, with the student\'s consent.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
      for (var i = 0; i < d.awards.length; i++) ...[award(d.awards[i]), if (i < d.awards.length - 1) gap()],
    ]);
  }
}
