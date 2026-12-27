import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../billing/billing_controller.dart';
import '../billing/billing_models.dart';
import '../core/format.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import 'loading_screen.dart';
import '../renewal/in_app_renewal.dart';

String _rs(int n) {
  if (n < 10000) return 'Rs $n';
  final s = n.toString();
  final last3 = s.substring(s.length - 3);
  var rest = s.substring(0, s.length - 3);
  final parts = <String>[];
  while (rest.length > 2) {
    parts.insert(0, rest.substring(rest.length - 2));
    rest = rest.substring(0, rest.length - 2);
  }
  if (rest.isNotEmpty) parts.insert(0, rest);
  return 'Rs ${parts.join(',')},$last3'; // Indian digit grouping, as on the web page
}

/// Board M29 (Billing). The same figures as the web page; Renew now opens the Renew screen (DC-298) and Receipt opens a five-minute file link (DC-295).
class BillingScreen extends ConsumerWidget {
  const BillingScreen({super.key, required this.onBack, required this.onRenew});
  final VoidCallback onBack;
  final VoidCallback onRenew; // Renew now opens the Renew screen (DC-298)

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final data = ref.watch(billingProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(billingProvider.notifier).refresh) : const LoadingScreen();
    } else {
      body = RefreshIndicator(
        onRefresh: ref.read(billingProvider.notifier).refresh,
        child: SingleChildScrollView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.all(pagePadding), child: _Body(d, onRenew: onRenew)),
      );
    }
    return Column(children: [
      OneTopBar(title: 'Billing', onBack: onBack, trailing: const OneBell()),
      Expanded(child: body),
    ]);
  }
}

class _Body extends ConsumerWidget {
  const _Body(this.d, {required this.onRenew});
  final BillingData d;
  final VoidCallback onRenew;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final (pillText, pillTone) = switch (d.status) {
      'grace' => ('Grace period', PillTone.amber),
      'expired' => ('Expired', PillTone.amber),
      _ => ('Active', PillTone.green),
    };

    Widget fact(String label, String value) => Container(
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
          child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(label, style: TextStyle(fontSize: 14, color: c.muted)),
            const SizedBox(width: 12),
            Flexible(child: Text(value, textAlign: TextAlign.right, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500))),
          ]),
        );

    final term = d.start != null && d.lastDay != null ? '${dayLabel(d.start!)} to ${dayLabel(d.lastDay!)}' : 'Not started';
    final priceLabel = d.priceOn != null ? 'Renewal price on ${dayLabel(d.priceOn!)}' : 'Renewal price';

    final canRenew = ref.watch(inAppRenewalProvider); // DC-369: off in the store apps

    // The three renewal states are the web page's; the board draws only the open one.
    Widget renewal() {
      if (d.state == 'renewed' && d.renewedUntil != null) {
        // TODO(QUESTION) OQ-291: this state and the next are not on board M29; the words are the web page's.
        return Padding(padding: const EdgeInsets.only(top: 12), child: Text('You are renewed until ${dayLabel(d.renewedUntil!)}. Nothing to pay now.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)));
      }
      if (d.open) {
        if (!canRenew) return const SizedBox.shrink();
        return Padding(padding: const EdgeInsets.only(top: 12), child: OneButton('Renew now', kind: OneButtonKind.primary, onPressed: onRenew));
      }
      return Padding(
        padding: const EdgeInsets.only(top: 12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('Renewal opens on ${d.opensOn != null ? dayLabel(d.opensOn!) : 'the date shown'}', style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600)),
          Text('30 days before the due date.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
          if (canRenew) ...const [SizedBox(height: 12), OneButton('Renew now', kind: OneButtonKind.primary)],
        ]),
      );
    }

    (String, PillTone) statusPill(String s) => switch (s) {
          'PAID' => ('Paid', PillTone.green),
          'CONFIRMING' => ('Pending', PillTone.amber),
          'NOT_PAID' => ('Failed', PillTone.red),
          _ => ('Cancelled', PillTone.neutral),
        };

    Widget payment(BillingPayment h) {
      final (t, tone) = statusPill(h.status);
      return Container(
        padding: const EdgeInsets.symmetric(vertical: 12),
        decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
        child: Column(children: [
          Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            Text(h.kind == 'joining' ? 'Membership, 52 weeks' : 'Renewal, 52 weeks', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
            OnePill(t, tone: tone),
          ]),
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              Text('${dayLabel(h.on)} · ${_rs(h.price)}', style: TextStyle(fontSize: 13, color: c.muted)),
              if (h.receipt)
                GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => ref.read(billingProvider.notifier).receipt(h.id),
                  child: Text('Receipt', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: c.blue)),
                ),
            ]),
          ),
        ]),
      );
    }

    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      const Text('Billing', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
      Padding(padding: const EdgeInsets.only(top: 4), child: Text('Your membership and payments.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
      const SizedBox(height: pageGap),
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const MonoLabel('Your membership'),
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              const Expanded(child: Text('DOS Club individual, 52 weeks', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600))),
              OnePill(pillText, tone: pillTone),
            ]),
          ),
          fact('Term', term),
          fact('Renewal due', d.due != null ? dayLabel(d.due!) : 'Not set'),
          if (canRenew) fact(priceLabel, d.price != null ? '${_rs(d.price!)}, without GST' : 'Not set'),
          if (canRenew) fact('Payment gateway charge', d.gatewayPercent > 0 ? '${d.gatewayPercent}% of the price, added on the payment page' : 'None'),
          if (d.idCardApprovedOn != null) fact('Student ID card', 'Approved on ${dayLabel(d.idCardApprovedOn!)}'),
          renewal(),
        ]),
      ),
      const SizedBox(height: pageGap),
      const Padding(padding: EdgeInsets.only(top: 6), child: Text('Payment history', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600))),
      const SizedBox(height: pageGap),
      if (d.history.isEmpty)
        // TODO(QUESTION) OQ-291: the empty state is the web page's words.
        Text('No payments yet. Your renewals appear here.', style: TextStyle(fontSize: 13.5, color: c.muted))
      else
        Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
          decoration: BoxDecoration(color: c.card, border: Border.all(color: c.border), borderRadius: BorderRadius.circular(16), boxShadow: oneCardShadow),
          child: Column(children: [for (final h in d.history) payment(h)]),
        ),
      const SizedBox(height: pageGap),
      Text('Payments are made on the Open Source Friday website. The receipt shows the price and the gateway charge. Billing is shown only to members who joined on their own. Students paid for by a college do not see this page.', style: TextStyle(fontSize: 12.5, height: 1.5, color: c.muted)),
    ]);
  }
}
