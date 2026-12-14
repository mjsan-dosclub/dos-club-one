import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/format.dart';
import '../core/theme.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../passport/passport_controller.dart';
import 'loading_screen.dart';

/// The public status page of the member's own passport, inside the app (DC-335, OQ-343). No board draws it: the wording is the web's Passport check (board 88): only the status, the ID and the issue date, read live.
class PassportStatusScreen extends ConsumerWidget {
  const PassportStatusScreen({super.key, required this.onBack});
  final VoidCallback onBack;

  static const _copy = {
    'active': ('Active', PillTone.green, 'This passport is valid', 'The student is a current member of DOS Club.'),
    'deactivated': ('Deactivated', PillTone.red, 'This passport is no longer valid', 'The membership behind it has ended.'),
    'expired': ('Expired', PillTone.amber, 'This passport has expired', 'The chapter term has ended.'),
  };

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final data = ref.watch(passportStatusProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: () => ref.invalidate(passportStatusProvider)) : const LoadingScreen();
    } else {
      final k = _copy[d.status] ?? _copy['active']!;
      body = RefreshIndicator(
        onRefresh: () async => ref.invalidate(passportStatusProvider),
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Passport check', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            Padding(padding: const EdgeInsets.only(top: 4), child: Text('Shows whether a DOS Club passport is still valid.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
            const SizedBox(height: pageGap),
            OneCard(
              padding: 18,
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                OnePill(k.$1, tone: k.$2),
                Padding(padding: const EdgeInsets.only(top: 12), child: Text(k.$3, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600))),
                Padding(padding: const EdgeInsets.only(top: 4), child: Text(k.$4, style: TextStyle(fontSize: 14, height: 1.5, color: c.muted))),
                Container(
                  width: double.infinity,
                  margin: const EdgeInsets.symmetric(vertical: 12),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: c.bg, borderRadius: BorderRadius.circular(12)),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    const MonoLabel('Passport ID'),
                    Padding(padding: const EdgeInsets.only(top: 2, bottom: 10), child: Text(d.passportId, style: const TextStyle(fontFamily: monoFont, fontSize: 14, fontWeight: FontWeight.w500))),
                    const MonoLabel('Issued'),
                    Padding(padding: const EdgeInsets.only(top: 2), child: Text(dayLabel(d.issuedAt), style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500))),
                  ]),
                ),
                Text('This page shows no name and no personal data.', style: TextStyle(fontSize: 12.5, height: 1.5, color: c.muted)),
              ]),
            ),
          ]),
        ),
      );
    }
    return Scaffold(backgroundColor: c.bg, body: SafeArea(child: Column(children: [OneTopBar(title: 'Public status page', onBack: onBack), Expanded(child: body)])));
  }
}
