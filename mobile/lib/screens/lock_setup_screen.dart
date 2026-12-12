import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/icons.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../lock/lock_controller.dart';
import '../lock/lock_prefs.dart';

/// Board M06 (App lock setup). Shown once after sign-in, and later from Settings.
class LockSetupScreen extends ConsumerStatefulWidget {
  const LockSetupScreen({super.key});
  @override
  ConsumerState<LockSetupScreen> createState() => _LockSetupScreenState();
}

class _LockSetupScreenState extends ConsumerState<LockSetupScreen> {
  late LockPrefs _chosen = ref.read(lockProvider).prefs;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final lock = ref.watch(lockProvider);
    final controller = ref.read(lockProvider.notifier);
    final none = !_chosen.biometric && !_chosen.passcode;

    Widget row(Widget text, Widget trailing, {bool last = false}) => Container(
          padding: const EdgeInsets.symmetric(vertical: 12),
          decoration: BoxDecoration(border: last ? null : Border(bottom: BorderSide(color: c.border))),
          child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [Expanded(child: text), const SizedBox(width: 14), trailing]),
        );

    return Scaffold(
      body: SafeArea(
        child: Column(children: [
          Container(
            height: 56,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            decoration: BoxDecoration(color: c.card, border: Border(bottom: BorderSide(color: c.border))),
            child: Row(children: [
              // The board: a 44 box with margin-left -10 (so the arrow lines up with the page edge), then an 8 gap.
              SizedBox(
                width: 34,
                height: 44,
                child: Transform.translate(
                  offset: const Offset(-10, 0),
                  child: OverflowBox(
                    maxWidth: 44,
                    alignment: Alignment.centerLeft,
                    child: Semantics(
                      button: true,
                      label: 'Back',
                      child: InkResponse(
                        onTap: controller.notNow,
                        radius: 22,
                        child: SizedBox(width: 44, height: 44, child: Center(child: OneIcon(OneIconShape.back, size: 22, color: c.ink))),
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              const Text('App lock', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600, letterSpacing: -0.18)),
              const Spacer(),
              const SizedBox(width: 34),
            ]),
          ),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(pagePadding),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text('Lock DOS Club One', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
                const SizedBox(height: 4),
                Text('Open the app with your fingerprint, face or phone passcode. Your sign-in stays the same as the web.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
                const SizedBox(height: pageGap),
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  child: Center(
                    child: Container(
                      width: 96,
                      height: 96,
                      decoration: BoxDecoration(color: c.greenWash, shape: BoxShape.circle),
                      child: Center(child: OneIcon(OneIconShape.fingerprint, size: 48, color: c.green)),
                    ),
                  ),
                ),
                const SizedBox(height: pageGap),
                OneCard(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    row(
                      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        const Text('Unlock with fingerprint or face', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w500)),
                        Text('Uses what you set up on your phone. DOS Club never sees or stores it.', style: TextStyle(fontSize: 12.5, height: 1.4, color: c.muted)),
                      ]),
                      OneSwitch(label: 'Unlock with fingerprint or face', value: _chosen.biometric, onChanged: (v) => setState(() => _chosen = _chosen.copyWith(biometric: v))),
                    ),
                    row(
                      const Text('Use my phone passcode if it does not work', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w500)),
                      OneSwitch(label: 'Use my phone passcode if it does not work', value: _chosen.passcode, onChanged: (v) => setState(() => _chosen = _chosen.copyWith(passcode: v))),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        const Text('Lock the app after', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w500)),
                        const SizedBox(height: 10),
                        OneSelect<LockDelay>(value: _chosen.delay, options: LockDelay.values, labelOf: (d) => d.label, onChanged: (d) => setState(() => _chosen = _chosen.copyWith(delay: d))),
                      ]),
                    ),
                  ]),
                ),
                const SizedBox(height: pageGap),
                const InfoBanner(title: 'Why it helps', body: 'If someone borrows your phone, they cannot open your certificates, Passport or profile.'),
                if (lock.setupProblem) ...[
                  const SizedBox(height: pageGap),
                  // TODO(QUESTION) OQ-260: wording is mine, the board has no state for a phone with no lock set up.
                  const InfoBanner(danger: true, title: 'Set up a lock on your phone first', body: 'Add a fingerprint, face or passcode in your phone settings, then come back.'),
                ],
                const SizedBox(height: pageGap),
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Column(children: [
                    OneButton('Turn on app lock', kind: OneButtonKind.primary, onPressed: none ? null : () => controller.turnOn(_chosen)),
                    const SizedBox(height: 10),
                    OneButton('Not now', onPressed: controller.notNow),
                  ]),
                ),
                const SizedBox(height: pageGap),
                Center(child: Text('You can change this later in Settings.', style: TextStyle(fontSize: 12.5, color: c.muted))),
              ]),
            ),
          ),
        ]),
      ),
    );
  }
}
