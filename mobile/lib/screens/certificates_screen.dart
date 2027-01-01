import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../certificates/certificate_preview.dart';
import '../certificates/certificates_controller.dart';
import '../certificates/certificates_models.dart';
import '../core/format.dart';
import '../core/theme.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import 'confirm_name_screen.dart';
import 'loading_screen.dart';

/// Board M11 (Certificates). Shown inside the signed-in shell with More selected, as on the board.
class CertificatesScreen extends ConsumerWidget {
  const CertificatesScreen({super.key, required this.onBack});
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final data = ref.watch(certificatesProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(certificatesProvider.notifier).refresh) : const LoadingScreen();
    } else {
      body = RefreshIndicator(
        onRefresh: ref.read(certificatesProvider.notifier).refresh,
        child: SingleChildScrollView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.all(pagePadding), child: _Body(d)),
      );
    }
    return Column(children: [
      OneTopBar(title: 'Certificates', onBack: onBack, trailing: const OneBell()),
      Expanded(child: body),
    ]);
  }
}

class _Body extends ConsumerWidget {
  const _Body(this.d);
  final CertificatesData d;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      const Text('Certificates', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
      const SizedBox(height: 4),
      Text('Every session you attended for 40 minutes or more.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
      const SizedBox(height: pageGap),
      if (!d.nameConfirmed) ...[
        InfoBanner(title: 'Confirm the name on your certificates', body: 'Check how your name will be printed.'),
        const SizedBox(height: 8),
        OneButton('Confirm name', onPressed: () {
          Navigator.of(context).push(MaterialPageRoute<void>(builder: (ctx) => ConfirmNameScreen(suggested: d.suggestedName, onBack: () => Navigator.of(ctx).pop())));
        }),
        const SizedBox(height: pageGap),
      ],
      if (d.certificates.isEmpty && d.pending.isEmpty)
        OneCard(child: Text('Your certificates appear here after each session you attend for 40 minutes or more.', style: TextStyle(fontSize: 14, height: 1.5, color: c.muted))),
      for (final item in d.certificates) ...[_CertCard(item, d.linkedinHelpUrl), const SizedBox(height: pageGap)],
      for (final p in d.pending) ...[_PendingCard(p), const SizedBox(height: pageGap)],
    ]);
  }
}

class _CertCard extends ConsumerStatefulWidget {
  const _CertCard(this.item, this.helpUrl);
  final CertificateItem item;
  final String helpUrl;
  @override
  ConsumerState<_CertCard> createState() => _CertCardState();
}

class _CertCardState extends ConsumerState<_CertCard> {
  bool _showLinkedIn = false;
  String? _failed;

  Future<void> _download(String kind) async {
    setState(() => _failed = null);
    final ok = await ref.read(certificatesProvider.notifier).download(widget.item.id, kind);
    if (!ok && mounted) setState(() => _failed = 'Could not open the ${kind.toUpperCase()}. Please try again.');
  }

  Widget _label(OneColors c, String text) => Text(text, style: TextStyle(fontFamily: appFont, fontSize: 11, letterSpacing: 1.1, color: c.muted));

  /// The certificate itself (DC-381): a loader while it is fetched, the plain label when it cannot be.
  Widget _preview(OneColors c, String id) => ref.watch(certificatePreviewProvider(id)).when(
        skipLoadingOnReload: false,
        loading: () => const CircularProgressIndicator(),
        error: (_, _) => _label(c, 'CERTIFICATE PREVIEW'),
        data: (bytes) => bytes == null
            ? _label(c, 'CERTIFICATE PREVIEW')
            : Image.memory(bytes, fit: BoxFit.contain, width: double.infinity, height: double.infinity, semanticLabel: 'Certificate preview', errorBuilder: (_, _, _) => _label(c, 'CERTIFICATE PREVIEW')),
      );

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final it = widget.item;
    return OneCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          height: 150,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(12),
            gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [c.greenWash, c.blueWash]),
            border: Border.all(color: c.border),
          ),
          clipBehavior: Clip.antiAlias,
          child: it.revoked ? _label(c, 'REVOKED') : _preview(c, it.id),
        ),
        const SizedBox(height: 12),
        Text(it.title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, height: 1.3)),
        Padding(
          padding: const EdgeInsets.only(top: 2, bottom: 12),
          child: Text('Session ${dayLabel(it.sessionDate)} · Issued ${dayMonthIst(it.issuedAt)}', style: TextStyle(fontSize: 13, color: c.muted)),
        ),
        if (it.revoked)
          const Align(alignment: Alignment.centerLeft, child: OnePill('Revoked'))
        else ...[
          Row(children: [
            OneButton('PDF', compact: true, onPressed: () => _download('pdf')),
            const SizedBox(width: 8),
            OneButton('PNG', compact: true, onPressed: () => _download('png')),
          ]),
          if (_failed != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_failed!, style: TextStyle(fontSize: 13, color: c.red))),
          const SizedBox(height: 8),
          OneButton(_showLinkedIn ? 'Hide LinkedIn details' : 'Add to LinkedIn', kind: OneButtonKind.primary, onPressed: () => setState(() => _showLinkedIn = !_showLinkedIn)),
          if (_showLinkedIn) ...[
            const SizedBox(height: 12),
            for (final r in it.linkedin)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  MonoLabel(r.label),
                  const SizedBox(height: 2),
                  SelectableText(r.value, style: const TextStyle(fontSize: 14)),
                ]),
              ),
            Padding(padding: const EdgeInsets.only(top: 4, bottom: 4), child: Text('Open your LinkedIn profile, choose Add profile section, then Licenses & certifications, and paste these values.', style: TextStyle(fontSize: 13, height: 1.5, color: c.muted))),
          ],
        ],
      ]),
    );
  }
}

class _PendingCard extends StatelessWidget {
  const _PendingCard(this.p);
  final PendingCertificate p;
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return OneCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const MonoLabel('Waiting for Zoom report'),
        const SizedBox(height: 6),
        Text(p.title ?? 'EP ${p.episode ?? '–'}', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
        Padding(padding: const EdgeInsets.only(top: 2, bottom: 8), child: Text('Session ${dayLabel(p.date)}', style: TextStyle(fontSize: 13, color: c.muted))),
        const Align(alignment: Alignment.centerLeft, child: OnePill('Pending')),
      ]),
    );
  }
}
