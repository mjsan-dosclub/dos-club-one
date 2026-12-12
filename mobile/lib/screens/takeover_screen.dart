import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../auth/auth_controller.dart';
import '../core/format.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';

/// Board M05: another device is signed in, so the app asks before it signs that device out.
class TakeoverScreen extends ConsumerWidget {
  const TakeoverScreen({super.key, this.now});
  final DateTime? now;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final s = ref.watch(authProvider);
    final controller = ref.read(authProvider.notifier);
    final device = s.device ?? 'Another device';
    final last = s.lastActive == null ? null : 'last active ${ago(s.lastActive!, now ?? DateTime.now())}';
    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const SizedBox(height: 8),
            const BrandLogo(height: 44),
            const SizedBox(height: pageGap),
            OneCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const MonoLabel('Security'),
                const SizedBox(height: 6),
                const Text('You are signed in on another device', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600)),
                const SizedBox(height: 4),
                Text('Your account can be active on one device at a time. If you continue here, the other device is signed out right away.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
                const SizedBox(height: 14),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(border: Border.all(color: c.border), borderRadius: BorderRadius.circular(14)),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(device, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                    if (last != null) Text(last, style: TextStyle(fontSize: 12.5, color: c.muted)),
                  ]),
                ),
                const SizedBox(height: 14),
                OneButton('Continue here', kind: OneButtonKind.primary, onPressed: controller.continueHere),
                const SizedBox(height: 8),
                OneButton('Cancel', onPressed: controller.cancelTakeover),
              ]),
            ),
            const SizedBox(height: pageGap),
            Text('Sharing one account between people is against the terms and is flagged for review.', style: TextStyle(fontSize: 12, height: 1.5, color: c.muted)),
          ]),
        ),
      ),
    );
  }
}
