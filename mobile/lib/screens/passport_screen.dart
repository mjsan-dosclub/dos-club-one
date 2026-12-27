import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/format.dart';
import '../core/theme.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../passport/passport_controller.dart';
import '../passport/passport_models.dart';
import 'loading_screen.dart';
import 'passport_status_screen.dart';
import '../renewal/in_app_renewal.dart';

/// Board M25 (Passport). The same data as the web page. Download PDF and Open public status page open the phone's browser (DC-296).
class PassportScreen extends ConsumerWidget {
  const PassportScreen({super.key, required this.onBack, required this.onRenew});
  final VoidCallback onBack;
  final VoidCallback onRenew; // Renew membership opens the Renew screen (DC-298)

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final data = ref.watch(passportProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(passportProvider.notifier).refresh) : const LoadingScreen();
    } else {
      body = RefreshIndicator(
        onRefresh: ref.read(passportProvider.notifier).refresh,
        child: SingleChildScrollView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.all(pagePadding), child: _Body(d, onRenew: onRenew)),
      );
    }
    return Column(children: [
      OneTopBar(title: 'Passport', onBack: onBack, trailing: const OneBell()),
      Expanded(child: body),
    ]);
  }
}

class _Body extends ConsumerStatefulWidget {
  const _Body(this.d, {required this.onRenew});
  final PassportData d;
  final VoidCallback onRenew;
  @override
  ConsumerState<_Body> createState() => _BodyState();
}

class _BodyState extends ConsumerState<_Body> {
  // TODO(QUESTION) OQ-293: "Showing 4 of 9 / Load 20 more" is on the board; the web page lists every session.
  int _shown = 4;
  bool _downloadFailed = false;

  @override
  Widget build(BuildContext context) {
    final d = widget.d;
    final c = OneColors.of(context);
    const sub = TextStyle(fontSize: 13);

    Widget title(String t, String s) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(t, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
          Padding(padding: const EdgeInsets.only(bottom: 6), child: Text(s, style: sub.copyWith(color: c.muted))),
        ]);

    Widget row(Widget head, Widget? below) => Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(vertical: 11),
          decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [head, ?below]),
        );

    Widget tile(String n, String label, String hint) => Expanded(
          child: Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: c.bg, borderRadius: BorderRadius.circular(12)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(n, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w600)),
              Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
              Text(hint, style: TextStyle(fontSize: 12, color: c.muted)),
            ]),
          ),
        );

    if (!d.active) {
      // The board's "Not available" card. TODO(QUESTION) OQ-294: shown for expired and deactivated alike; the Renew button only for expired.
      return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const _Head(),
        const SizedBox(height: pageGap),
        OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const MonoLabel('Not available'),
            const Padding(padding: EdgeInsets.only(top: 6), child: Text('Your Passport is paused', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600))),
            Padding(padding: const EdgeInsets.only(top: 2), child: Text(ref.watch(inAppRenewalProvider) ? 'Your membership has ended. Renew to see it again. Your certificates stay downloadable.' : 'Your membership has ended. Your certificates stay downloadable.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
            if (d.status == 'expired' && ref.watch(inAppRenewalProvider)) Padding(padding: const EdgeInsets.only(top: 12), child: OneButton('Renew membership', kind: OneButtonKind.primary, onPressed: widget.onRenew)),
          ]),
        ),
      ]);
    }

    final verified = d.skills.where((k) => k.label == 'Verified by DOS Club').length;
    final shown = d.sessions.take(_shown).toList();
    PillTone tone(String label) => switch (label) {
          'Verified by DOS Club' => PillTone.green,
          'Workshop exposure' => PillTone.blue,
          _ => PillTone.neutral,
        };

    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      const _Head(),
      const SizedBox(height: pageGap),
      OneCard(
        padding: 18,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(d.name, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w600)),
                if (d.line.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 2), child: Text(d.line, style: TextStyle(fontSize: 13, height: 1.45, color: c.muted))),
              ]),
            ),
            const SizedBox(width: 8),
            const OnePill('Active', tone: PillTone.green),
          ]),
          Container(
            width: double.infinity,
            margin: const EdgeInsets.symmetric(vertical: 12),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: c.bg, borderRadius: BorderRadius.circular(12)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const MonoLabel('Passport ID'),
              Padding(padding: const EdgeInsets.only(top: 2), child: Text(d.passportId, style: const TextStyle(fontFamily: appFont, fontSize: 14, fontWeight: FontWeight.w500))),
              if (d.memberSince != null) Padding(padding: const EdgeInsets.only(top: 2), child: Text('Member since ${dayLabel(d.memberSince!)}', style: TextStyle(fontSize: 12.5, color: c.muted))),
            ]),
          ),
          Padding(padding: const EdgeInsets.only(bottom: 12), child: Text('Anyone who scans the QR code on your PDF sees only Active, Deactivated or Expired. No name, no marks.', style: TextStyle(fontSize: 12.5, height: 1.5, color: c.muted))),
          OneButton('Download PDF', kind: OneButtonKind.primary, onPressed: d.canDownload ? _download : null),
          if (_downloadFailed) Padding(padding: const EdgeInsets.only(top: 8), child: Text('Could not make the PDF. Try again.', style: TextStyle(fontSize: 12.5, color: c.red))),
          if (!d.canDownload && d.missing.isNotEmpty)
            // TODO(QUESTION) OQ-292: not on the board; the heading and the labels are the web page's checklist.
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text('Finish your profile to download your passport', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
                for (final m in d.missing) Padding(padding: const EdgeInsets.only(top: 4), child: Text('· $m', style: TextStyle(fontSize: 12.5, height: 1.5, color: c.muted))),
              ]),
            ),
          const SizedBox(height: 8),
          OneButton('Open public status page', onPressed: () {
            Navigator.of(context).push(MaterialPageRoute<void>(builder: (ctx) => PassportStatusScreen(onBack: () => Navigator.of(ctx).pop())));
          }),
        ]),
      ),
      const SizedBox(height: pageGap),
      Row(children: [
        tile('${d.sessions.length}', 'Sessions attended', 'each one has a certificate'),
        const SizedBox(width: 10),
        tile('${d.certificates}', 'Certificates', 'one per session of 40+ min'),
      ]),
      const SizedBox(height: 10),
      Row(children: [
        tile('${d.skills.length}', 'Skills', '$verified verified, ${d.skills.length - verified} self'),
        const SizedBox(width: 10),
        tile('${d.hackathons.length}', 'Hackathons', 'from Accomplishments'),
      ]),
      const SizedBox(height: pageGap),
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          title('Sessions', 'Only sessions with a certificate'),
          if (d.sessions.isEmpty) Text('No sessions of 40 minutes or more yet.', style: sub.copyWith(color: c.muted)),
          for (final s in shown)
            row(
              Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, crossAxisAlignment: CrossAxisAlignment.start, children: [
                Expanded(child: Text(s.title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600))),
                const SizedBox(width: 8),
                const OnePill('Present', tone: PillTone.green),
              ]),
              Text.rich(TextSpan(style: TextStyle(fontSize: 12.5, color: c.muted), children: [
                TextSpan(text: '${dayWeekShort(s.date)}${s.certificateId != null ? ' · ' : ''}'),
                if (s.certificateId != null) TextSpan(text: s.certificateId, style: const TextStyle(fontFamily: appFont, fontSize: 11.5)),
              ])),
            ),
          if (d.sessions.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                Text('Showing ${shown.length} of ${d.sessions.length}', style: TextStyle(fontSize: 13, color: c.muted)),
                if (shown.length < d.sessions.length)
                  GestureDetector(behavior: HitTestBehavior.opaque, onTap: () => setState(() => _shown += 20), child: Text('Load 20 more', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: c.blue))),
              ]),
            ),
          Padding(padding: const EdgeInsets.only(top: 10), child: Text('Only sessions where you were present for 40 minutes or more appear here, because that is when the certificate is issued. It shows you took part. It is learning exposure, not proof of a skill.', style: TextStyle(fontSize: 12.5, height: 1.5, color: c.muted))),
        ]),
      ),
      const SizedBox(height: pageGap),
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          title('Skills', 'Each one shows its source'),
          if (d.skills.isEmpty) Text('No skills yet. Add them in Skills.', style: sub.copyWith(color: c.muted)),
          for (final k in d.skills)
            row(
              Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                Expanded(child: Text(k.name, style: const TextStyle(fontWeight: FontWeight.w700))),
                const SizedBox(width: 8),
                OnePill(k.label, tone: tone(k.label)),
              ]),
              Text(k.source, style: TextStyle(fontSize: 12.5, color: c.muted)),
            ),
        ]),
      ),
      const SizedBox(height: pageGap),
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          title('Certificates', 'One per session of 40 minutes or more'),
          if (d.certs.isEmpty) Text('Your certificates appear here after each session you attend.', style: sub.copyWith(color: c.muted)),
          for (final k in d.certs)
            row(
              Text(k.certificateId, style: const TextStyle(fontFamily: appFont, fontSize: 12)),
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(k.session, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                if (k.speaker.isNotEmpty) Text(k.speaker, style: TextStyle(fontSize: 12.5, color: c.muted)),
              ]),
            ),
        ]),
      ),
      const SizedBox(height: pageGap),
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          title('Hackathons', 'From Skills → My profile → Accomplishments'),
          if (d.hackathons.isEmpty) Text('No hackathons added.', style: sub.copyWith(color: c.muted)),
          for (final h in d.hackathons)
            Container(
              padding: const EdgeInsets.symmetric(vertical: 10),
              decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
              child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, crossAxisAlignment: CrossAxisAlignment.start, children: [
                Flexible(child: Text(h.title, style: TextStyle(fontSize: 14, color: c.muted))),
                const SizedBox(width: 12),
                Flexible(child: Text([h.role, h.date].whereType<String>().where((s) => s.isNotEmpty).join(' · '), textAlign: TextAlign.right, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500))),
              ]),
            ),
        ]),
      ),
    ]);
  }

  Future<void> _download() async {
    final ok = await ref.read(passportProvider.notifier).download();
    if (mounted) setState(() => _downloadFailed = !ok);
  }
}

class _Head extends StatelessWidget {
  const _Head();
  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Text('Passport', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
        Padding(padding: const EdgeInsets.only(top: 4), child: Text('Your verified record. Download it as a PDF to share.', style: TextStyle(fontSize: 13.5, height: 1.5, color: OneColors.of(context).muted))),
      ]);
}
