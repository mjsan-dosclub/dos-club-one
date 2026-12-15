import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/theme_choice.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';

/// Board M37 (Appearance): Match my phone, Light or Dark, then Save. Kept on this phone only (DC-292).
class AppearanceScreen extends ConsumerStatefulWidget {
  const AppearanceScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  ConsumerState<AppearanceScreen> createState() => _AppearanceScreenState();
}

class _AppearanceScreenState extends ConsumerState<AppearanceScreen> {
  late ThemeMode? _pick = ref.read(themeChoiceProvider);

  Future<void> _save() async {
    await ref.read(themeChoiceProvider.notifier).choose(_pick);
    widget.onBack();
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    Widget option(ThemeMode? mode, String title, String sub, OneColors preview) {
      final on = _pick == mode;
      return Semantics(
        button: true,
        selected: on,
        child: GestureDetector(
          onTap: () => setState(() => _pick = mode),
          child: Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(color: c.card, border: Border.all(color: on ? c.green : c.border), borderRadius: BorderRadius.circular(16), boxShadow: oneCardShadow),
            child: Row(children: [
              Container(
                width: 22,
                height: 22,
                alignment: Alignment.center,
                decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: on ? c.green : c.checkBorder, width: 2)),
                child: on ? Container(width: 10, height: 10, decoration: BoxDecoration(shape: BoxShape.circle, color: c.green)) : null,
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
                  Text(sub, style: TextStyle(fontSize: 12.5, color: c.muted)),
                ]),
              ),
              const SizedBox(width: 14),
              Container(
                width: 52,
                height: 40,
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(color: preview.bg, border: Border.all(color: OneColors.light.border), borderRadius: BorderRadius.circular(10)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Container(height: 6, decoration: BoxDecoration(color: preview.ink, borderRadius: BorderRadius.circular(3))),
                  const SizedBox(height: 4),
                  FractionallySizedBox(widthFactor: 0.6, child: Container(height: 6, decoration: BoxDecoration(color: preview.muted, borderRadius: BorderRadius.circular(3)))),
                ]),
              ),
            ]),
          ),
        ),
      );
    }

    return Column(children: [
      OneTopBar(title: 'Appearance', onBack: widget.onBack),
      Expanded(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Appearance', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            const SizedBox(height: 4),
            Text('Choose how DOS Club One looks on this phone.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
            const SizedBox(height: pageGap),
            option(null, 'Match my phone', 'Follows your phone setting, day or night', OneColors.light),
            const SizedBox(height: pageGap),
            option(ThemeMode.light, 'Light', 'Always light', OneColors.light),
            const SizedBox(height: pageGap),
            option(ThemeMode.dark, 'Dark', 'Easier on the eyes at night, saves battery on OLED screens', OneColors.dark),
            const SizedBox(height: pageGap),
            const InfoBanner(title: 'Saved on this phone', body: 'Your choice is remembered on this device. Sign in on another phone and it follows that phone.'),
            const SizedBox(height: pageGap),
            OneButton('Save', kind: OneButtonKind.primary, onPressed: _save),
          ]),
        ),
      ),
    ]);
  }
}
