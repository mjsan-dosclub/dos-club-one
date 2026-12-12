import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../auth/auth_controller.dart';
import '../core/icons.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../lock/lock_controller.dart';

/// Board M07 (App locked).
class LockedScreen extends ConsumerWidget {
  const LockedScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final lock = ref.watch(lockProvider);
    final controller = ref.read(lockProvider.notifier);
    final first = (ref.watch(authProvider).me?.name ?? '').split(' ').first;
    final prefs = lock.prefs;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(pagePadding),
          child: Column(children: [
            Expanded(
              child: SingleChildScrollView(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 420),
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(10, 60, 10, 20),
                    child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                      const BrandLogo(height: 50),
                      const SizedBox(height: pageGap),
                      Container(
                        margin: const EdgeInsets.symmetric(vertical: 10),
                        width: 84,
                        height: 84,
                        decoration: BoxDecoration(color: c.card, shape: BoxShape.circle, border: Border.all(color: c.border)),
                        child: Center(child: OneIcon(OneIconShape.lock, size: 38, color: c.ink)),
                      ),
                      const SizedBox(height: pageGap),
                      const Text('DOS Club One is locked', textAlign: TextAlign.center, style: TextStyle(fontSize: 24, fontWeight: FontWeight.w600, letterSpacing: -0.48)),
                      const SizedBox(height: pageGap),
                      Text(first.isEmpty ? 'Use your fingerprint or face to open it.' : 'Use your fingerprint or face to open it, $first.', textAlign: TextAlign.center, style: TextStyle(fontSize: 14, height: 1.5, color: c.muted)),
                    ]),
                  ),
                ),
              ),
            ),
            if (prefs.biometric) ...[
              OneButton('Unlock with fingerprint or face', kind: OneButtonKind.primary, onPressed: () => controller.unlock(passcode: false)),
              const SizedBox(height: pageGap),
            ],
            if (prefs.passcode) ...[
              OneButton('Use phone passcode', onPressed: () => controller.unlock(passcode: true)),
              const SizedBox(height: pageGap),
            ],
            Semantics(
              button: true,
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: controller.signInWithAccount,
                child: Padding(
                  padding: const EdgeInsets.all(8),
                  child: Center(child: Text('Sign in with my account instead', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: c.blue))),
                ),
              ),
            ),
            if (lock.showFailure) ...[
              const SizedBox(height: pageGap),
              OneCard(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const MonoLabel('Could not unlock'),
                  const SizedBox(height: 6),
                  Text('We could not recognise you', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: c.red)),
                  const SizedBox(height: 2),
                  Text('Try again, or use your phone passcode. After $maxLockTries tries you sign in with your account.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
                  const SizedBox(height: 12),
                  OneButton('Try again', onPressed: () => controller.unlock(passcode: !prefs.biometric)),
                ]),
              ),
            ],
          ]),
        ),
      ),
    );
  }
}
