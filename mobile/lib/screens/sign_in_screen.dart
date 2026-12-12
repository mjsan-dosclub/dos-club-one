import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../auth/auth_controller.dart';
import '../core/links.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';

/// Board "Main" (welcome and sign-in).
class SignInScreen extends ConsumerWidget {
  const SignInScreen({super.key, this.invite});
  final String? invite;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final auth = ref.watch(authProvider);
    final open = ref.read(linkOpenerProvider);
    void go(String p) => ref.read(authProvider.notifier).signIn(p, invite: invite);

    Widget stat(String n, String l) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(n, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w600)),
          Text(l, style: TextStyle(fontSize: 12, color: c.muted)),
        ]);

    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const SizedBox(height: 8),
            const Align(alignment: Alignment.centerLeft, child: BrandLogo(height: 44)),
            const SizedBox(height: pageGap),
            Text.rich(
              TextSpan(children: [
                const TextSpan(text: 'Your Friday night just got a '),
                TextSpan(text: 'commit history.', style: TextStyle(color: c.green)),
              ]),
              style: const TextStyle(fontSize: 34, height: 1.1, fontWeight: FontWeight.w600, letterSpacing: -0.85),
            ),
            const SizedBox(height: pageGap),
            Text('Live every Friday at 7 PM IST. Learn from people who ship real software, then map your skills to real roles.', style: TextStyle(fontSize: 15, height: 1.5, color: c.muted)),
            const SizedBox(height: pageGap),
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(children: [stat('20', 'episodes'), const SizedBox(width: 18), stat('2,056', 'registrations'), const SizedBox(width: 18), stat('52', 'weeks a year')]),
            ),
            const SizedBox(height: pageGap),
            OneCard(
              padding: 20,
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text('Welcome back', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600)),
                const SizedBox(height: 2),
                Text('Sign in to DOS Club One', style: TextStyle(fontSize: 13.5, color: c.muted)),
                const SizedBox(height: 14),
                ProviderButton(provider: 'Google', onPressed: () => go('google')),
                const SizedBox(height: 10),
                ProviderButton(provider: 'Microsoft', onPressed: () => go('microsoft')),
                const SizedBox(height: 10),
                ProviderButton(provider: 'GitHub', onPressed: () => go('github')),
                const SizedBox(height: 14),
                if (auth.problem != null)
                  const Padding(
                    padding: EdgeInsets.only(bottom: 14),
                    child: InfoBanner(danger: true, title: 'We could not sign you in', body: 'Something went wrong on the way back to the app. Please try again.'),
                  ),
                const InfoBanner(title: 'DOS Club One is invite-only', body: 'Use the account your invitation was sent to.'),
                const SizedBox(height: 12),
                Text('By signing in you agree to the Terms and Privacy Policy.', style: TextStyle(fontSize: 12, height: 1.5, color: c.muted)),
              ]),
            ),
            const SizedBox(height: pageGap),
            Center(
              child: Text.rich(
                TextSpan(children: [
                  const TextSpan(text: 'Need access? '),
                  linkSpan('Join through Open Source Friday ↗', () => open(OneLinks.joinOsf), style: TextStyle(fontSize: 14, color: c.blue, fontWeight: FontWeight.w500)),
                ]),
                style: TextStyle(fontSize: 14, color: c.muted),
              ),
            ),
            const SizedBox(height: pageGap),
            Center(
              child: Text.rich(
                TextSpan(children: [
                  const TextSpan(text: '© 2026 Descience Open Source Club · '),
                  linkSpan('Help', () => open(OneLinks.contact), style: TextStyle(fontSize: 12, color: c.muted)),
                  const TextSpan(text: ' · '),
                  linkSpan('Privacy', () => open(OneLinks.privacy), style: TextStyle(fontSize: 12, color: c.muted)),
                  linkSpan('Terms', () => open(OneLinks.terms), style: TextStyle(fontSize: 12, color: c.muted)),
                ]),
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 12, color: c.muted),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}
