import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/fields.dart';
import '../core/format.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../home/home_controller.dart';
import '../renewal/id_card_picker.dart';
import '../renewal/renewal_controller.dart';
import '../renewal/renewal_models.dart';

const _degreeLevels = ["Master's", 'Another degree'];

String _rs(int n) => 'Rs $n';

/// Boards M26 to M28 (Renew). The same page as the web: details, the master's ID card, the price; the payment is made on the website and the app asks for the result when it is back (DC-298).
class RenewalScreen extends ConsumerWidget {
  const RenewalScreen({super.key, required this.onBack, required this.onHome});
  final VoidCallback onBack;
  final VoidCallback onHome;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final data = ref.watch(renewalProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? _LoadError(onRetry: ref.read(renewalProvider.notifier).refresh) : const _Skeleton();
    } else {
      body = _Body(d, onHome: onHome);
    }
    return Column(children: [
      OneTopBar(title: 'Renew', onBack: onBack, trailing: const OneBell()),
      Expanded(child: body),
    ]);
  }
}

/// Board M27 "Loading": four grey bars in a card while the renewal loads (OQ-329, owner chose the bars).
class _Skeleton extends StatelessWidget {
  const _Skeleton();

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Padding(
      padding: const EdgeInsets.all(pagePadding),
      child: Align(
        alignment: Alignment.topCenter,
        child: OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const MonoLabel('Loading'),
            for (final w in const [0.7, 0.45, 0.6, 0.35])
              Padding(padding: const EdgeInsets.only(top: 12), child: FractionallySizedBox(widthFactor: w, child: Container(height: 14, decoration: BoxDecoration(color: c.track, borderRadius: BorderRadius.circular(8))))),
          ]),
        ),
      ),
    );
  }
}

/// Board M27 "Could not load": the card shown inside the Renew page when the renewal cannot be loaded.
class _LoadError extends StatelessWidget {
  const _LoadError({required this.onRetry});
  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return SingleChildScrollView(
      padding: const EdgeInsets.all(pagePadding),
      child: OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const MonoLabel('Could not load'),
          Padding(padding: const EdgeInsets.only(top: 6), child: Text('We could not load your renewal', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: c.red))),
          Padding(padding: const EdgeInsets.only(top: 2), child: Text('Check your connection and try again.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
          Padding(padding: const EdgeInsets.only(top: 12), child: OneButton('Try again', kind: OneButtonKind.primary, onPressed: onRetry)),
        ]),
      ),
    );
  }
}

/// The payment the student started: shown as the M28 cards until it is done.
class _Pay {
  const _Pay({required this.id, this.status = 'CONFIRMING', this.renewedUntil, this.termStart});
  final String id, status;
  final String? renewedUntil, termStart;
}

class _Body extends ConsumerStatefulWidget {
  const _Body(this.d, {required this.onHome});
  final RenewalData d;
  final VoidCallback onHome;
  @override
  ConsumerState<_Body> createState() => _BodyState();
}

class _BodyState extends ConsumerState<_Body> with WidgetsBindingObserver {
  late String _year;
  late bool _masters;
  late String _level;
  String? _picked, _cardError, _payError;
  bool _sending = false, _busy = false;
  _Pay? _pay;
  Timer? _timer;
  final _formKey = GlobalKey();

  @override
  void initState() {
    super.initState();
    final d = widget.d;
    _year = d.yearOptions.contains(d.yearOfStudy) ? d.yearOfStudy! : (d.yearOptions.isNotEmpty ? d.yearOptions.first : '');
    _masters = d.claim != null;
    _level = d.claim?.degreeLevel ?? _degreeLevels.first;
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    _timer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  // The payment page is in the phone's browser: when the app is back, ask for the result.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _check();
  }

  Future<void> _check() async {
    final p = _pay;
    if (p == null || p.status != 'CONFIRMING') return;
    final s = await ref.read(renewalProvider.notifier).status(p.id);
    if (!mounted || s == null || s.status == 'CONFIRMING') return;
    _timer?.cancel();
    setState(() => _pay = _Pay(id: p.id, status: s.status, renewedUntil: s.renewedUntil, termStart: s.termStart));
    if (s.status == 'PAID') {
      ref.invalidate(homeProvider);
      ref.invalidate(renewalProvider);
    }
  }

  Future<void> _continue() async {
    setState(() {
      _busy = true;
      _payError = null;
    });
    final r = await ref.read(renewalProvider.notifier).pay(_year);
    if (!mounted) return;
    if (r.id == null) {
      setState(() {
        _busy = false;
        _payError = r.message ?? 'We could not start the payment. Nothing was charged.';
      });
      return;
    }
    setState(() {
      _busy = false;
      _pay = _Pay(id: r.id!);
    });
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 4), (_) => _check());
  }

  Future<void> _pick(IdCardSource source) async {
    final card = await ref.read(idCardPickerProvider).pick(source);
    if (card == null || !mounted) return;
    setState(() {
      _sending = true;
      _cardError = null;
    });
    final r = await ref.read(renewalProvider.notifier).sendCard(_level, card);
    if (!mounted) return;
    setState(() {
      _sending = false;
      _picked = r.ok ? card.name : null;
      _cardError = r.ok ? null : (r.message ?? 'Something went wrong. Please try again.');
    });
  }

  void _toForm() => setState(() {
        _pay = null;
        _payError = null;
      });

  void _scrollToForm() {
    final ctx = _formKey.currentContext;
    if (ctx != null) Scrollable.ensureVisible(ctx, duration: const Duration(milliseconds: 250), alignment: 0.05);
  }

  @override
  Widget build(BuildContext context) {
    final d = widget.d;
    final c = OneColors.of(context);
    Widget gap() => const SizedBox(height: pageGap);

    Widget card(String eyebrow, String title, String text, {Widget? button, bool bad = false}) => OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            MonoLabel(eyebrow),
            Padding(padding: const EdgeInsets.only(top: 6), child: Text(title, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: bad ? c.red : c.ink))),
            Padding(padding: const EdgeInsets.only(top: 2), child: Text(text, style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
            if (button != null) Padding(padding: const EdgeInsets.only(top: 12), child: button),
          ]),
        );

    Widget scroll(Widget child) => RefreshIndicator(
          onRefresh: ref.read(renewalProvider.notifier).refresh,
          child: SingleChildScrollView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.all(pagePadding), child: child),
        );

    // M28: what happens after the payment page.
    final p = _pay;
    if (p != null) {
      final Widget result = switch (p.status) {
        'PAID' => card('Renewed', 'You are renewed', 'Your new term is ${p.termStart != null ? dayLabel(p.termStart!) : dayLabel(d.due ?? '')} to ${dayLabel(p.renewedUntil ?? d.newLastDay ?? '')}. A receipt is in Billing.', button: OneButton('Go to Home', kind: OneButtonKind.primary, onPressed: widget.onHome)),
        'NOT_PAID' => card('Not paid', 'The payment did not go through', 'You were not charged. Try again when you are ready.', bad: true, button: OneButton('Try again', kind: OneButtonKind.primary, onPressed: _toForm)),
        'CANCELLED' => card('Cancelled', 'You cancelled the payment', 'Nothing was charged.', button: OneButton('Back to renewal', onPressed: _toForm)),
        _ => card('Confirming', 'We are confirming your payment', 'This usually takes under a minute. You can leave this screen.'),
      };
      return scroll(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [const _Title(), gap(), result]));
    }

    final q = d.quote;
    final claim = d.claim;
    final toForm = OneButton('Renew membership', kind: OneButtonKind.primary, onPressed: _scrollToForm);
    final top = switch (d.state) {
      'renewed' => card('Already renewed', 'You are renewed until ${dayLabel(d.renewedUntil ?? '')}', 'Nothing to do now.'),
      'grace' => card('Grace period', 'Your membership ended. ${d.daysLeft ?? 0} ${d.daysLeft == 1 ? 'day' : 'days'} of access left', 'Renew now to keep your sessions, certificates and Passport.', button: toForm),
      'seat_not_kept' => card('Seat not kept', 'Your account shows as expired', 'Your college did not keep your seat for the new year.', button: toForm),
      'ended' => card('Membership ended', 'Your membership has ended', 'Your certificates stay downloadable. Renew to join sessions again.', button: toForm),
      _ => d.termKind == 'active' && d.daysLeft != null && d.daysLeft! <= 30 && d.due != null
          ? InfoBanner(
              // TODO(QUESTION) OQ-297: the board words the banner for "30 days"; today and tomorrow use the web page's words.
              title: d.daysLeft == 0 ? 'Your membership ends today' : (d.daysLeft == 1 ? 'Your membership ends tomorrow' : 'Your membership ends in ${d.daysLeft} days'),
              body: d.daysLeft! <= 1 ? 'Renew today to keep your access.' : 'Renew by ${dayLabel(d.due!)} to keep access.',
              warn: true,
            )
          : null,
    };
    if (d.state == 'renewed' || q == null) {
      return scroll(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [const _Title(), gap(), ?top]));
    }

    String tierLabel(String t) => switch (t) {
          'UNDER_1Y' => 'passed out under 1 year',
          'OVER_1Y' => 'passed out over 1 year',
          'MASTERS' => "master's",
          _ => 'studying',
        };

    Widget row(String k, String v) => Container(
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
          child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Flexible(child: Text(k, style: TextStyle(fontSize: 14, color: c.muted))),
            const SizedBox(width: 12),
            Flexible(child: Text(v, textAlign: TextAlign.right, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500))),
          ]),
        );

    Widget dropZone() => CustomPaint(
          painter: _DashedBorder(c.checkBorder),
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(color: c.dropFill, borderRadius: BorderRadius.circular(12)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(_picked ?? claim?.fileName ?? 'No file chosen', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500)),
              Padding(padding: const EdgeInsets.only(bottom: 10), child: Text('JPG only, up to 2 MB', style: TextStyle(fontSize: 12, color: c.muted))),
              Wrap(spacing: 8, runSpacing: 8, children: [
                OneButton('Take photo', compact: true, onPressed: _sending || claim?.status == 'APPROVED' ? null : () => _pick(IdCardSource.camera)),
                OneButton('Choose from gallery', compact: true, onPressed: _sending || claim?.status == 'APPROVED' ? null : () => _pick(IdCardSource.gallery)),
              ]),
            ]),
          ),
        );

    final canPay = d.canPay && !_busy;
    final review = claim == null
        ? null
        : switch (claim.status) {
            'APPROVED' => card('Approved', 'Your ID card is approved', 'You can pay ${_rs(q.price)} for 52 weeks. The gateway charge is added on the payment page.'),
            'NOT_APPROVED' => card('Not approved', 'We could not accept your ID card', '${claim.reason != null ? 'Reason: ${claim.reason}. ' : ''}Upload a clear JPG, up to 2 MB.', bad: true, button: OneButton('Upload again', kind: OneButtonKind.primary, onPressed: () => _pick(IdCardSource.gallery))),
            _ => card('Under review', 'Your ID card is being reviewed', 'We will email you and notify you when it is approved. You cannot pay yet.'),
          };
    // The price is locked from the passing-out year (board M27); it shows once the student is not claiming a master's price.
    final locked = q.tier == 'UNDER_1Y' || q.tier == 'OVER_1Y'
        ? card(
            q.tier == 'UNDER_1Y' ? 'Price locked, passed out under 1 year' : 'Price locked, passed out over 1 year',
            _rs(q.price),
            'Your passing-out year, ${d.passOutYear}, was ${q.tier == 'UNDER_1Y' ? 'less' : 'more'} than a year ago, so the ${_rs(q.price)} price applies.${q.tier == 'OVER_1Y' ? ' The price cannot be changed.' : ''}',
          )
        : null;

    return scroll(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      const _Title(),
      gap(),
      ?top,
      if (top != null) gap(),
      OneCard(
        key: _formKey,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Padding(padding: EdgeInsets.only(bottom: 12), child: Text('Your details for renewal', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600))),
          OneField(
            label: 'Year of study',
            required: true,
            hint: 'You can pick ${d.yearOptions.length > 1 ? '${d.yearOptions.sublist(0, d.yearOptions.length - 1).join(', ')} or ${d.yearOptions.last}' : d.yearOptions.join()}.',
            child: OneSelect<String>(value: _year, options: d.yearOptions, labelOf: (v) => v, onChanged: (v) => setState(() => _year = v)),
          ),
          const SizedBox(height: 14),
          OneField(label: 'Passing-out year', required: true, hint: 'From your profile. It is locked at renewal so the price cannot be changed by mistake. Write to DOS Club if it is wrong.', child: OneReadBox('${d.passOutYear}', locked: true)),
          const SizedBox(height: 14),
          OneCheck(
            value: _masters,
            label: "I am studying for a master's or another degree",
            onChanged: (v) {
              setState(() {
                _masters = v;
                if (!v) {
                  _picked = null;
                  _cardError = null;
                }
              });
              if (!v && claim != null) ref.read(renewalProvider.notifier).withdrawCard();
            },
          ),
          if (_masters) ...[
            const SizedBox(height: 14),
            OneField(
              label: 'Degree level',
              required: true,
              child: IgnorePointer(ignoring: claim?.status == 'APPROVED', child: OneSelect<String>(value: _level, options: _degreeLevels, labelOf: (v) => v, onChanged: (v) => setState(() => _level = v))),
            ),
            const SizedBox(height: 14),
            OneField(label: 'Student ID card', required: true, hint: 'Only DOS Club staff see it. It is kept until your membership expires.', error: _cardError, child: dropZone()),
          ],
        ]),
      ),
      if (review != null) ...[gap(), review],
      if (locked != null && claim == null) ...[gap(), locked],
      gap(),
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const MonoLabel('Membership'),
          const Padding(padding: EdgeInsets.symmetric(vertical: 6), child: Text('DOS Club individual, 52 weeks', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600))),
          if (d.joinedOn != null) row('Member since', dayLabel(d.joinedOn!)),
          if (d.due != null) row('Renewal due', dayLabel(d.due!)),
          if (d.due != null && d.newLastDay != null) row('New term', '${dayLabel(d.due!)} to ${dayLabel(d.newLastDay!)}'),
          row('Membership price, ${tierLabel(q.tier)}', _rs(q.price)),
          row('Payment gateway charge', q.gatewayPercent > 0 ? '${q.gatewayPercent}% of the price, added on the payment page' : 'None'),
          Padding(
            padding: const EdgeInsets.only(top: 14, bottom: 4),
            child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, crossAxisAlignment: CrossAxisAlignment.baseline, textBaseline: TextBaseline.alphabetic, children: [
              Text('Price, without GST', style: TextStyle(fontSize: 13.5, color: c.muted)),
              Text(_rs(q.price), style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w600)),
            ]),
          ),
        ]),
      ),
      gap(),
      OneButton(_busy ? 'Opening…' : 'Continue to payment', kind: OneButtonKind.primary, onPressed: canPay ? _continue : null),
      if (_payError != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_payError!, textAlign: TextAlign.center, style: TextStyle(fontSize: 12.5, color: c.red))),
      gap(),
      Text(
        '${d.canPay ? '' : 'Available after your ID card is approved. '}The total with the gateway charge is shown before you pay. You pay on the Open Source Friday website, then come back here.',
        textAlign: TextAlign.center,
        style: TextStyle(fontSize: 12.5, color: c.muted),
      ),
    ]));
  }
}

class _Title extends StatelessWidget {
  const _Title();
  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Text('Renew your membership', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
        Padding(padding: const EdgeInsets.only(top: 4), child: Text('Keep your sessions, certificates, Skills and Passport for another 52 weeks.', style: TextStyle(fontSize: 13.5, height: 1.5, color: OneColors.of(context).muted))),
      ]);
}

/// The 1.5 dashed border of the ID card drop zone (board M26), radius 12.
class _DashedBorder extends CustomPainter {
  const _DashedBorder(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5;
    final path = Path()..addRRect(RRect.fromRectAndRadius(Offset.zero & size, const Radius.circular(12)));
    for (final m in path.computeMetrics()) {
      for (double d = 0; d < m.length; d += 8) {
        canvas.drawPath(m.extractPath(d, (d + 4).clamp(0, m.length)), paint);
      }
    }
  }

  @override
  bool shouldRepaint(_DashedBorder old) => old.color != color;
}
