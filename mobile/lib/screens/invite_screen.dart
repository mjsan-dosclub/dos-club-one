import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../auth/auth_controller.dart';
import '../auth/invite_controller.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';

/// Board M02 (Seat invite): opened from the link in the invitation email.
class InviteScreen extends ConsumerWidget {
  const InviteScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final invite = ref.watch(inviteProvider);
    final auth = ref.watch(authProvider);
    final preview = invite.preview!;
    void go(String provider) => ref.read(authProvider.notifier).signIn(provider, invite: invite.token);

    return Scaffold(
      body: SafeArea(
        child: Column(children: [
          OneTopBar(title: 'Seat invite', onBack: ref.read(inviteProvider.notifier).close),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(pagePadding),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const SizedBox(height: 4),
                const SizedBox(height: pageGap),
                const MonoLabel('Seat invite'),
                const SizedBox(height: pageGap),
                // The web page shows "Your college" when the invite has no college name.
                Text(preview.college ?? 'Your college', style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w600, height: 1.15, letterSpacing: -0.52)),
                const SizedBox(height: 4),
                Text('has reserved a seat for you', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w500, height: 1.15, color: c.muted)),
                const SizedBox(height: pageGap),
                Text('This link works once and only for the email your college registered. Sign in with that account to claim your seat.', style: TextStyle(fontSize: 14, height: 1.5, color: c.muted)),
                const SizedBox(height: pageGap),
                OneCard(
                  padding: 18,
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    const MonoLabel('Invited email'),
                    const SizedBox(height: 4),
                    Text(preview.maskedEmail, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
                    const SizedBox(height: 14),
                    if (ref.watch(appleSignInProvider).available) ...[
                      ProviderButton(provider: 'Apple', onPressed: () => go('apple')),
                      const SizedBox(height: 10),
                    ],
                    ProviderButton(provider: 'Google', emphasis: true, onPressed: () => go('google')),
                    const SizedBox(height: 10),
                    ProviderButton(provider: 'Microsoft', onPressed: () => go('microsoft')),
                    const SizedBox(height: 10),
                    ProviderButton(provider: 'GitHub', onPressed: () => go('github')),
                  ]),
                ),
                if (auth.problem == 'invite_mismatch') ...[
                  const SizedBox(height: pageGap),
                  // The board shows the address the student signed in with; the server never sends it to the app (OQ-261).
                  const InfoBanner(warn: true, title: 'This is a different account', body: 'Use the account the invite was sent to, or ask your college admin to resend it to another email.'),
                ],
                const SizedBox(height: pageGap),
                Center(child: Text('© 2026 Descience Open Source Club', style: TextStyle(fontSize: 12, color: c.muted))),
              ]),
            ),
          ),
        ]),
      ),
    );
  }
}
