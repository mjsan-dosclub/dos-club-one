import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../auth/auth_controller.dart';
import '../core/icons.dart';
import '../core/links.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../home/home_controller.dart';
import '../notifications/notifications_controller.dart';
import '../renewal/in_app_renewal.dart';
import 'loading_screen.dart';

/// Board M31 (More). Rows whose screens are not built yet are drawn as on the board and do nothing yet (DC-289).
class MoreTab extends ConsumerWidget {
  const MoreTab({super.key, required this.onCertificates, required this.onSettings, required this.onProfile, required this.onBilling, required this.onPassport, required this.onCommunity, required this.onNotifications});
  final VoidCallback onNotifications;
  final VoidCallback onCertificates;
  final VoidCallback onProfile;
  final VoidCallback onBilling;
  final VoidCallback onPassport;
  final VoidCallback onCommunity;
  final VoidCallback onSettings;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final home = ref.watch(homeProvider);
    final d = home.value;
    if (d == null) {
      return home.hasError ? LoadingScreen(offline: true, onRetry: ref.read(homeProvider.notifier).refresh) : const LoadingScreen();
    }
    final email = ref.watch(authProvider).me?.email ?? '';
    final notes = ref.watch(notificationsProvider).value?.count ?? 0;
    final grace = d.chapter.graceDaysLeft;
    final initials = d.name.trim().split(RegExp(r'\s+')).take(2).map((w) => w.isEmpty ? '' : w[0]).join().toUpperCase();
    final open = ref.read(linkOpenerProvider);

    Widget row(OneIconShape icon, String title, {String? sub, VoidCallback? onTap, bool chevron = true, bool last = false}) => InkWell(
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minHeight: 44),
            padding: const EdgeInsets.symmetric(vertical: 13),
            decoration: BoxDecoration(border: last ? null : Border(bottom: BorderSide(color: c.border))),
            child: Row(children: [
              Container(width: 38, height: 38, decoration: BoxDecoration(color: c.greenWash, borderRadius: BorderRadius.circular(12)), child: Center(child: OneIcon(icon, size: 20, color: c.green))),
              const SizedBox(width: 14),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
                  if (sub != null) Text(sub, style: TextStyle(fontSize: 12.5, color: c.muted)),
                ]),
              ),
              if (chevron) OneIcon(OneIconShape.chevron, size: 22, color: c.muted),
            ]),
          ),
        );

    Widget group(List<Widget> rows) => Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
          decoration: BoxDecoration(color: c.card, border: Border.all(color: c.border), borderRadius: BorderRadius.circular(16), boxShadow: oneCardShadow),
          child: Column(children: rows),
        );

    final small = TextStyle(fontSize: 12, height: 1.5, color: c.muted);
    return Column(children: [
      Container(
        height: 56,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        decoration: BoxDecoration(color: c.card, border: Border(bottom: BorderSide(color: c.border))),
        child: const Row(children: [BrandLogo(height: 37), Spacer(), OneBell()]),
      ),
      Expanded(
        child: RefreshIndicator(
          onRefresh: ref.read(homeProvider.notifier).refresh,
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(pagePadding),
            child: Column(children: [
              Row(children: [
                Container(width: 56, height: 56, alignment: Alignment.center, decoration: BoxDecoration(color: c.blueWash, shape: BoxShape.circle), child: Text(initials, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: c.blue))),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(d.name, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w600)),
                    Text(email, style: TextStyle(fontSize: 13, color: c.muted)),
                    const SizedBox(height: 4),
                    grace == null ? const OnePill('Active', tone: PillTone.green) : OnePill('Grace: $grace ${grace == 1 ? 'day' : 'days'}', tone: PillTone.amber),
                  ]),
                ),
              ]),
              const SizedBox(height: pageGap),
              group([
                row(OneIconShape.certificate, 'Certificates', sub: d.certificatesReady == 0 ? 'None yet' : '${d.certificatesReady} ready to download', onTap: onCertificates),
                row(OneIconShape.passport, 'Passport', onTap: onPassport),
                row(OneIconShape.star, 'Tips and hall of fame', onTap: onCommunity),
                row(OneIconShape.bell, 'Notifications', sub: notes > 0 ? '$notes new' : null, onTap: onNotifications),
                if (d.hasBilling && ref.watch(inAppRenewalProvider)) row(OneIconShape.card, 'Billing', sub: 'Membership and payments', onTap: onBilling),
                row(OneIconShape.person, 'My profile', last: true, onTap: onProfile),
              ]),
              const SizedBox(height: pageGap),
              group([
                row(OneIconShape.gear, 'Settings', sub: 'App lock, alerts, storage', onTap: onSettings),
                row(OneIconShape.signOut, 'Sign out', chevron: false, last: true, onTap: () => ref.read(authProvider.notifier).signOut()),
              ]),
              const SizedBox(height: pageGap),
              Text.rich(
                TextSpan(children: [
                  const TextSpan(text: 'DOS Club One · An initiative of Touchmark Descience Pvt Ltd\n'),
                  linkSpan('Privacy', () => open(OneLinks.privacy), style: small),
                  const TextSpan(text: ' · '),
                  linkSpan('Terms', () => open(OneLinks.terms), style: small),
                  const TextSpan(text: ' · '),
                  linkSpan('Code of Conduct', () => open(OneLinks.conduct), style: small),
                  const TextSpan(text: ' · '),
                  linkSpan('Request your data', () => open(OneLinks.requestData), style: small),
                ]),
                textAlign: TextAlign.center,
                style: small,
              ),
            ]),
          ),
        ),
      ),
    ]);
  }
}
