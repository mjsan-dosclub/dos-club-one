import 'package:material_ui/material_ui.dart';

import 'theme.dart';
import 'tokens.dart';

/// Numbers below are copied from the canvas boards (Main, M04, M05, M36): pill buttons, 16 radius cards, 16 page padding.
const pagePadding = 16.0;
const pageGap = 14.0;

enum OneButtonKind { primary, secondary }

class OneButton extends StatelessWidget {
  const OneButton(this.label, {super.key, this.onPressed, this.kind = OneButtonKind.secondary});
  final String label;
  final VoidCallback? onPressed;
  final OneButtonKind kind;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final enabled = onPressed != null;
    final primary = kind == OneButtonKind.primary && enabled;
    final bg = !enabled ? c.track : (primary ? c.greenFill : c.card);
    final fg = !enabled ? c.muted : (primary ? const Color(0xFFFFFFFF) : c.ink);
    final border = primary ? c.greenFill : c.border;
    return Semantics(
      button: true,
      enabled: enabled,
      label: label,
      child: Material(
        color: bg,
        shape: StadiumBorder(side: BorderSide(color: border)),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onPressed,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 46, minWidth: double.infinity),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
              child: Center(
                child: Text(label, style: TextStyle(fontFamily: monoFont, fontSize: 12.5, fontWeight: FontWeight.w500, letterSpacing: 12.5 * 0.02, color: fg)),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class OneCard extends StatelessWidget {
  const OneCard({super.key, required this.child, this.padding = 16});
  final Widget child;
  final double padding;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Container(
      width: double.infinity,
      padding: EdgeInsets.all(padding),
      decoration: BoxDecoration(
        color: c.card,
        border: Border.all(color: c.border),
        borderRadius: BorderRadius.circular(16),
        boxShadow: const [BoxShadow(color: Color(0x0D10222B), blurRadius: 24, offset: Offset(0, 8))],
      ),
      child: child,
    );
  }
}

/// The blue information banner (Main "invite-only", M05).
class InfoBanner extends StatelessWidget {
  const InfoBanner({super.key, required this.title, required this.body, this.danger = false});
  final String title, body;
  final bool danger;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final accent = danger ? c.red : c.blue;
    final wash = danger ? c.redWash : c.blueWash;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(color: wash, border: Border.all(color: accent.withValues(alpha: 0.2)), borderRadius: BorderRadius.circular(14)),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          width: 22,
          height: 22,
          alignment: Alignment.center,
          decoration: BoxDecoration(color: danger ? c.red : c.blue, shape: BoxShape.circle),
          child: Text(danger ? '!' : 'i', style: TextStyle(color: Theme.of(context).brightness == Brightness.dark ? c.bg : const Color(0xFFFFFFFF), fontSize: 13, fontWeight: FontWeight.w700)),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title, style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14, color: c.ink)),
            const SizedBox(height: 2),
            Text(body, style: TextStyle(fontSize: 13, height: 1.45, color: c.muted)),
          ]),
        ),
      ]),
    );
  }
}

/// Small mono label above a card title ("SECURITY", "NEXT SESSION").
class MonoLabel extends StatelessWidget {
  const MonoLabel(this.text, {super.key, this.color});
  final String text;
  final Color? color;
  @override
  Widget build(BuildContext context) => Text(text.toUpperCase(), style: TextStyle(fontFamily: monoFont, fontSize: 10.5, letterSpacing: 10.5 * 0.1, color: color ?? OneColors.of(context).muted));
}

/// The DOS Club One logo: the light file on light screens, the dark file on dark screens (owner files, 13 Dec 2026).
class BrandLogo extends StatelessWidget {
  const BrandLogo({super.key, this.height = 44});
  final double height;
  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Image.asset(dark ? 'assets/brand/dos-club-one-dark.png' : 'assets/brand/dos-club-one-light.png', height: height, semanticLabel: 'DOS Club One', fit: BoxFit.contain);
  }
}

class ProviderButton extends StatelessWidget {
  const ProviderButton({super.key, required this.provider, required this.onPressed});
  final String provider; // Google, Microsoft, GitHub
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;
    final asset = provider == 'GitHub' && dark ? 'github_dark' : provider.toLowerCase();
    return Semantics(
      button: true,
      label: 'Continue with $provider',
      excludeSemantics: true,
      child: Material(
        color: c.card,
        shape: StadiumBorder(side: BorderSide(color: c.border)),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onPressed,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48, minWidth: double.infinity),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
              child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                Image.asset('assets/brand/$asset.png', width: 22, height: 22),
                const SizedBox(width: 12),
                Text('Continue with $provider', style: TextStyle(fontFamily: monoFont, fontSize: 13, fontWeight: FontWeight.w500, color: c.ink)),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}

/// A tappable piece of text inside a sentence. A WidgetSpan does not inherit the sentence's style, so pass the full [style].
InlineSpan linkSpan(String text, VoidCallback onTap, {TextStyle? style}) => WidgetSpan(
      alignment: PlaceholderAlignment.baseline,
      baseline: TextBaseline.alphabetic,
      child: Semantics(
        link: true,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onTap,
          child: Text(text, style: style),
        ),
      ),
    );

/// On/off switch from board M06: 46 x 28 pill, 22 knob inset 3.
class OneSwitch extends StatelessWidget {
  const OneSwitch({super.key, required this.value, required this.onChanged, required this.label});
  final bool value;
  final ValueChanged<bool> onChanged;
  final String label;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Semantics(
      toggled: value,
      label: label,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => onChanged(!value),
        child: Container(
          width: 46,
          height: 28,
          decoration: BoxDecoration(color: value ? c.greenFill : c.switchOff, borderRadius: BorderRadius.circular(999)),
          child: Align(
            alignment: value ? Alignment.centerRight : Alignment.centerLeft,
            child: Container(
              margin: const EdgeInsets.all(3),
              width: 22,
              height: 22,
              decoration: const BoxDecoration(color: Color(0xFFFFFFFF), shape: BoxShape.circle),
            ),
          ),
        ),
      ),
    );
  }
}

/// A closed choice box from the boards: 46 high, radius 12, text 15 and a small arrow. Opens a menu of [options].
class OneSelect<T> extends StatelessWidget {
  const OneSelect({super.key, required this.value, required this.options, required this.labelOf, required this.onChanged});
  final T value;
  final List<T> options;
  final String Function(T) labelOf;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return PopupMenuButton<T>(
      initialValue: value,
      onSelected: onChanged,
      position: PopupMenuPosition.under,
      itemBuilder: (_) => [for (final o in options) PopupMenuItem<T>(value: o, child: Text(labelOf(o)))],
      child: Container(
        constraints: const BoxConstraints(minHeight: 46),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        decoration: BoxDecoration(color: c.card, border: Border.all(color: c.border), borderRadius: BorderRadius.circular(12)),
        child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          Text(labelOf(value), style: TextStyle(fontSize: 15, color: c.ink)),
          Text('▾', style: TextStyle(fontFamily: monoFont, color: c.muted)),
        ]),
      ),
    );
  }
}
