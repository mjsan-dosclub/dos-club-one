import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../auth/auth_controller.dart';
import '../auth/auth_models.dart';
import '../auth/sign_in_speakers.dart';
import '../core/icons.dart';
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
    void go(String p) =>
        ref.read(authProvider.notifier).signIn(p, invite: invite);

    final speakers =
        ref.watch(signInSpeakersProvider).asData?.value ??
        const <SignInSpeaker>[];

    Widget tile(
      OneIconShape icon,
      String title,
      String body,
      bool short,
    ) => Expanded(
      child: Container(
        padding: const EdgeInsets.fromLTRB(10, 10, 10, 10),
        decoration: BoxDecoration(
          color: c.card,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: c.border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            OneIcon(icon, size: 18, color: c.green),
            const SizedBox(height: 6),
            Text(
              title,
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
            ),
            if (!short) ...[
              const SizedBox(height: 2),
              Text(
                body,
                style: TextStyle(fontSize: 11.5, height: 1.35, color: c.muted),
              ),
            ],
          ],
        ),
      ),
    );

    return Scaffold(
      body: SafeArea(
        // Fits the screen without scrolling: spaces stretch and shrink, and the optional parts drop out on a short phone.
        child: LayoutBuilder(
          builder: (context, box) {
            final h = box.maxHeight;
            final showFaces = h >= 640 && speakers.isNotEmpty;
            final short = h < 600;
            return Padding(
              padding: const EdgeInsets.symmetric(horizontal: pagePadding),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const SizedBox(height: 8),
                  const Align(
                    alignment: Alignment.centerLeft,
                    child: BrandLogo(height: 40),
                  ),
                  const Spacer(flex: 2),
                  Text.rich(
                    TextSpan(
                      children: [
                        const TextSpan(text: 'Your Friday night just got a '),
                        TextSpan(
                          text: 'commit history.',
                          style: TextStyle(color: c.green),
                        ),
                      ],
                    ),
                    style: TextStyle(
                      fontSize: h < 700 ? 26 : 30,
                      height: 1.1,
                      fontWeight: FontWeight.w600,
                      letterSpacing: -0.75,
                    ),
                  ),
                  if (showFaces) ...[
                    const Spacer(),
                    Row(
                      children: [
                        SpeakerFaces(speakers: speakers),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            'Speakers from industry',
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                              color: c.ink,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                  const Spacer(flex: 2),
                  const Text(
                    'Welcome back',
                    style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'Tap to sign in',
                    style: TextStyle(fontSize: 13, color: c.muted),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: ProviderButton(
                          provider: 'Google',
                          compact: true,
                          onPressed: () => go('google'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: ProviderButton(
                          provider: 'Microsoft',
                          compact: true,
                          onPressed: () => go('microsoft'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: ProviderButton(
                          provider: 'GitHub',
                          compact: true,
                          onPressed: () => go('github'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  if (auth.problem != null)
                    const Padding(
                      padding: EdgeInsets.only(bottom: 10),
                      child: InfoBanner(
                        danger: true,
                        title: 'We could not sign you in',
                        body: 'Something went wrong on the way back to the app. Please try again.',
                      ),
                    ),
                  const InfoBanner(
                    title: 'DOS Club One is invite-only',
                    body: 'Use the account your invitation was sent to.',
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'By signing in you agree to the Terms and Privacy Policy.',
                    style: TextStyle(
                      fontSize: 11.5,
                      height: 1.4,
                      color: c.muted,
                    ),
                  ),
                  const Spacer(flex: 2),
                  IntrinsicHeight(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        tile(
                          OneIconShape.certificate,
                          'Certificates',
                          'Every session you attend, verifiable.',
                          short,
                        ),
                        const SizedBox(width: 8),
                        tile(
                          OneIconShape.bars,
                          'Skills',
                          'Map your skills to roles. New roles added often.',
                          short,
                        ),
                        const SizedBox(width: 8),
                        tile(
                          OneIconShape.code,
                          'Hackathons',
                          'Find teams and events.',
                          short,
                        ),
                      ],
                    ),
                  ),
                  const Spacer(),
                  Center(
                    child: Text.rich(
                      TextSpan(
                        children: [
                          const TextSpan(text: 'Need access? '),
                          linkSpan(
                            'Join through Open Source Friday ↗',
                            () => open(OneLinks.joinOsf),
                            style: TextStyle(
                              fontSize: 14,
                              color: c.blue,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ),
                      style: TextStyle(fontSize: 14, color: c.muted),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Center(
                    child: Text.rich(
                      TextSpan(
                        children: [
                          const TextSpan(
                            text: '© 2026 Descience Open Source Club · ',
                          ),
                          linkSpan(
                            'Help',
                            () => open(OneLinks.contact),
                            style: TextStyle(fontSize: 12, color: c.muted),
                          ),
                          const TextSpan(text: ' · '),
                          linkSpan(
                            'Privacy',
                            () => open(OneLinks.privacy),
                            style: TextStyle(fontSize: 12, color: c.muted),
                          ),
                          const TextSpan(text: ' · '),
                          linkSpan(
                            'Terms',
                            () => open(OneLinks.terms),
                            style: TextStyle(fontSize: 12, color: c.muted),
                          ),
                        ],
                      ),
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 12, color: c.muted),
                    ),
                  ),
                  const SizedBox(height: 8),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}
