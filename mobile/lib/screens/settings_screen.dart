import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../auth/auth_controller.dart';
import '../core/icons.dart';
import '../core/fields.dart';
import '../core/links.dart';
import '../core/theme_choice.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../lock/lock_controller.dart';
import '../lock/lock_prefs.dart';

/// Board M32 (Settings). Working: App lock, Lock after, Sign out of this device, Terms and Privacy (DC-290).
/// The rest is drawn as on the board and does nothing yet: it needs a server or a screen that does not exist.
class SettingsScreen extends ConsumerStatefulWidget {
  const SettingsScreen({super.key, required this.onBack});
  final VoidCallback onBack;

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  bool _cleared = false;

  @override
  Widget build(BuildContext context) {
    final onBack = widget.onBack;
    final c = OneColors.of(context);
    final lock = ref.watch(lockProvider);
    final lockCtl = ref.read(lockProvider.notifier);
    final on = lock.prefs.enabled;
    final theme = ref.watch(themeChoiceProvider);
    final version = ref.watch(appVersionProvider).asData?.value ?? '';

    Widget section(String t) => Padding(padding: const EdgeInsets.only(top: 6), child: Text(t, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600)));

    Widget group(List<Widget> rows, {double vertical = 2, double pad = 16}) => Container(
          width: double.infinity,
          padding: EdgeInsets.symmetric(horizontal: pad, vertical: vertical),
          decoration: BoxDecoration(color: c.card, border: Border.all(color: c.border), borderRadius: BorderRadius.circular(16), boxShadow: oneCardShadow),
          child: Column(children: rows),
        );

    BoxDecoration line(bool last) => BoxDecoration(border: last ? null : Border(bottom: BorderSide(color: c.border)));

    Widget toggle(String title, String? sub, bool value, ValueChanged<bool> onChanged, {bool last = false}) => Container(
          padding: const EdgeInsets.symmetric(vertical: 12),
          decoration: line(last),
          child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(title, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w500)),
                if (sub != null) Text(sub, style: TextStyle(fontSize: 12.5, height: 1.4, color: c.muted)),
              ]),
            ),
            const SizedBox(width: 14),
            OneSwitch(label: title, value: value, onChanged: onChanged),
          ]),
        );

    Widget row(OneIconShape icon, String title, {String? sub, VoidCallback? onTap, bool chevron = true, bool last = false, Widget? trailing, Widget? below}) => InkWell(
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minHeight: 44),
            padding: const EdgeInsets.symmetric(vertical: 13),
            decoration: line(last),
            child: Column(children: [
              Row(children: [
              Container(width: 38, height: 38, decoration: BoxDecoration(color: c.greenWash, borderRadius: BorderRadius.circular(12)), child: Center(child: OneIcon(icon, size: 20, color: c.green))),
              const SizedBox(width: 14),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
                  if (sub != null) Text(sub, style: TextStyle(fontSize: 12.5, color: c.muted)),
                ]),
              ),
              ?trailing,
              if (chevron) OneIcon(OneIconShape.chevron, size: 22, color: c.muted),
              ]),
              if (below != null) Padding(padding: const EdgeInsets.only(top: 12), child: below),
            ]),
          ),
        );

    Widget fact(String label, String value, {bool last = false}) => Container(
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: line(last),
          child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            Text(label, style: TextStyle(fontSize: 14, color: c.muted)),
            const SizedBox(width: 12),
            Flexible(child: Text(value, textAlign: TextAlign.right, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500))),
          ]),
        );

    // Not built yet: drawn as on the board, no action.
    Widget idle(String title, String? sub, {bool last = false}) => toggle(title, sub, true, (_) {}, last: last);

    return Column(children: [
      OneTopBar(title: 'Settings', onBack: onBack, trailing: const OneBell()),
      Expanded(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Settings', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            const SizedBox(height: pageGap - 8),
            section('Security'),
            const SizedBox(height: pageGap),
            group([
              toggle('App lock', 'Fingerprint, face or phone passcode', on, (v) => v ? lockCtl.turnOn(lock.prefs) : lockCtl.turnOff()),
              InkWell(
                onTap: on ? () => lockCtl.setDelay(LockDelay.values[(lock.prefs.delay.index + 1) % LockDelay.values.length]) : null,
                child: Container(
                  constraints: const BoxConstraints(minHeight: 44),
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  decoration: line(false),
                  child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                    const Text('Lock after', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w500)),
                    Text(lock.prefs.delay.label, style: TextStyle(fontSize: 13, color: on ? c.ink : c.muted)),
                  ]),
                ),
              ),
              row(OneIconShape.signOut, 'Sign out of this device', sub: 'You can use one device at a time', last: true, onTap: () => ref.read(authProvider.notifier).signOut()),
            ]),
            if (lock.setupProblem) ...[
              const SizedBox(height: pageGap),
              const InfoBanner(danger: true, title: 'Set up a lock on your phone first', body: 'Add a fingerprint, face or passcode in your phone settings, then come back.'),
            ],
            const SizedBox(height: pageGap),
            section('Appearance'),
            const SizedBox(height: pageGap),
            group([
              row(OneIconShape.star, 'Theme', sub: ThemeChoice.label(theme), chevron: false, last: true, below: OneSegmented<ThemeMode?>(
                value: theme,
                options: const [null, ThemeMode.light, ThemeMode.dark],
                labelOf: (m) => switch (m) { ThemeMode.light => 'Light', ThemeMode.dark => 'Dark', _ => 'Phone' },
                onChanged: (m) => ref.read(themeChoiceProvider.notifier).choose(m),
              )),
            ]),
            const SizedBox(height: pageGap),
            section('Notifications'),
            const SizedBox(height: pageGap),
            group([
              idle('Push notifications', 'Session reminders, certificates, hackathon matches'),
              idle('Email', 'Join link, certificate ready, chapter ending'),
              row(OneIconShape.bell, 'Hackathon alerts', sub: 'Saved and alerts', last: true),
            ]),
            const SizedBox(height: pageGap),
            section('Storage and data'),
            const SizedBox(height: pageGap),
            group([
              fact('App and data on this phone', ''),
              const SizedBox(height: 12),
              OneButton('Clear saved data on this phone', onPressed: () async {
                await ref.read(lockProvider.notifier).clearChoices();
                if (mounted) setState(() => _cleared = true);
              }),
              const SizedBox(height: 8),
              Align(alignment: Alignment.centerLeft, child: Text('Certificates and your record stay in your account. Only copies kept on this phone are removed.', style: TextStyle(fontSize: 12.5, color: c.muted))),
            ], vertical: 16),
            if (_cleared) ...[
              const SizedBox(height: pageGap),
              // TODO(QUESTION) OQ-279: wording is mine, the board has no state after clearing.
              const InfoBanner(title: 'Saved data cleared', body: 'You are still signed in. The app lock is off until you turn it on again.'),
            ],
            const SizedBox(height: pageGap),
            section('About'),
            const SizedBox(height: pageGap),
            group([
              fact('Version', version),
              row(OneIconShape.card, 'Terms and Privacy', onTap: () => ref.read(linkOpenerProvider)(OneLinks.terms)),
              row(OneIconShape.person, 'Request your data'),
              row(OneIconShape.signOut, 'Delete my account', chevron: false, last: true),
            ], vertical: 4),
          ]),
        ),
      ),
    ]);
  }
}
