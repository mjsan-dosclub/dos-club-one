import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../auth/auth_controller.dart';
import '../core/format.dart';
import '../core/links.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';

/// Board M04 (access stopped) and the "Signed in elsewhere" card. The email address is not shown: the server never sends it to the app (OQ-254).
class BlockedScreen extends ConsumerWidget {
  const BlockedScreen({super.key, required this.replaced});
  final bool replaced;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = ref.watch(authProvider);
    final c = OneColors.of(context);
    final card = replaced ? _replaced(s) : _forReason(s);
    final controller = ref.read(authProvider.notifier);
    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const SizedBox(height: 8),
            const BrandLogo(height: 44),
            const SizedBox(height: pageGap),
            const Text('Access stopped', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            const SizedBox(height: 4),
            Text('Each state shows the reason, the date, and one clear next step.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
            const SizedBox(height: pageGap),
            OneCard(
              padding: 18,
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                MonoLabel(card.label, color: card.danger ? c.red : null),
                const SizedBox(height: 6),
                Text(card.title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600, height: 1.3)),
                const SizedBox(height: 4),
                Text(card.body, style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
                const SizedBox(height: 12),
                for (final b in card.buttons) ...[
                  OneButton(b == 'Remind me by email' && ref.watch(authProvider).reminderSaved ? 'Reminder saved' : b, kind: b == card.buttons.first ? OneButtonKind.primary : OneButtonKind.secondary, onPressed: _action(b, controller, ref)), // "View my passport" waits for the Passport screen (OQ-258)
                  const SizedBox(height: 8),
                ],
                OneButton('Back to sign in', onPressed: controller.backToSignIn),
              ]),
            ),
            const SizedBox(height: pageGap),
            Center(child: Text('Need help? info@descienceosclub.com', style: TextStyle(fontSize: 12.5, color: c.muted))),
          ]),
        ),
      ),
    );
  }

  VoidCallback? _action(String label, AuthController controller, WidgetRef ref) {
    final open = ref.read(linkOpenerProvider);
    return switch (label) {
      'Sign in again' => controller.backToSignIn,
      'Remind me by email' => ref.read(authProvider).reminderSaved ? null : controller.remindMe,
      'Join on OSF' => () => open(OneLinks.joinOsf),
      'Contact support' || 'Contact college admin' => () => open(OneLinks.contact),
      _ => null,
    };
  }

  _Card _replaced(AuthState s) => _Card(
        'Signed in elsewhere',
        'You were signed out',
        'Your account was opened on another device${s.at == null ? '' : ' at ${istTime(s.at!)}'}. Sign in again to continue here.',
        const ['Sign in again'],
      );

  // Copy: boards M04; "different account", "suspended" and "conflict" use the web wording because the boards are silent on them.
  _Card _forReason(AuthState s) {
    final ch = s.chapter ?? 'Your';
    return switch (s.reason) {
      BlockedReason.notEnrolled => const _Card('Not enrolled yet', 'Your email is not on a roster', 'We could not find this email in any college chapter. Ask your college admin to send you an invite, or join through Open Source Friday.', ['Join on OSF', 'Contact support']),
      BlockedReason.chapterNotStarted => _Card('Chapter not active', '$ch chapter starts on ${s.at == null ? 'its start date' : dayLabel(s.at!)}', 'Your seat is reserved. Sessions open to you on that date. We will email you when it starts.', const ['Remind me by email']),
      BlockedReason.chapterExpired => const _Card('Chapter expired', 'Your college chapter has ended', 'Your passport and certificates are safe and downloadable. New sessions need a new membership.', ['Join on OSF', 'View my passport']),
      BlockedReason.chapterSuspended => const _Card('Chapter suspended', 'Your college chapter is suspended', 'Please contact your college admin or DOS Club support.', ['Contact support'], danger: true),
      BlockedReason.deactivated => _Card('Account deactivated', s.at == null ? 'Your access was removed' : 'Your access was removed on ${dayLabel(s.at!)}', 'Your college admin removed this seat. Your past certificates stay valid. Contact your college admin to ask why.', const ['Contact college admin'], danger: true),
      BlockedReason.conflict => const _Card('Account conflict', 'This account cannot sign in', 'This sign-in is already linked to another member. Please contact support.', ['Contact support'], danger: true),
      BlockedReason.inviteMismatch => const _Card('Different account', 'This is a different account', 'Use the account the invite was sent to, or ask your college admin to resend it to another email.', ['Contact college admin'], danger: true),
      _ => const _Card('Access stopped', 'We could not sign you in', 'Please try again, or contact support.', ['Contact support']),
    };
  }
}

class _Card {
  const _Card(this.label, this.title, this.body, this.buttons, {this.danger = false});
  final String label, title, body;
  final List<String> buttons;
  final bool danger;
}
