import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../notifications/notifications_controller.dart';

import 'icons.dart';
import 'theme.dart';
import 'tokens.dart';

/// Numbers below are copied from the canvas boards (Main, M04, M05, M36): pill buttons, 16 radius cards, 16 page padding.
const pagePadding = 16.0;
const pageGap = 14.0;

/// Card shadow from the boards: 0 8px 24px rgba(16,34,43,.05).
const oneCardShadow = [BoxShadow(color: Color(0x0D10222B), blurRadius: 24, offset: Offset(0, 8))];

enum OneButtonKind { primary, secondary }

class OneButton extends StatelessWidget {
  const OneButton(this.label, {super.key, this.onPressed, this.kind = OneButtonKind.secondary, this.compact = false});
  final String label;
  final bool compact; // sized to its text (board M11 PDF and PNG), not full width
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
            constraints: BoxConstraints(minHeight: 46, minWidth: compact ? 0 : double.infinity),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
              child: Center(
                child: Text(label, style: TextStyle(fontFamily: appFont, fontSize: 12.5, fontWeight: FontWeight.w600, letterSpacing: 0, color: fg)),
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
        boxShadow: oneCardShadow,
      ),
      child: child,
    );
  }
}

/// The blue information banner (Main "invite-only", M05).
class InfoBanner extends StatelessWidget {
  const InfoBanner({super.key, required this.title, required this.body, this.danger = false, this.warn = false});
  final String title, body;
  final bool danger;
  final bool warn; // amber "!" banner (board M02 different account)

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final accent = danger ? c.red : (warn ? c.amber : c.blue);
    final wash = danger ? c.redWash : (warn ? c.amberWash : c.blueWash);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(color: wash, border: Border.all(color: accent.withValues(alpha: 0.2)), borderRadius: BorderRadius.circular(14)),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          width: 22,
          height: 22,
          alignment: Alignment.center,
          decoration: BoxDecoration(color: accent, shape: BoxShape.circle),
          child: Text(danger || warn ? '!' : 'i', style: TextStyle(color: Theme.of(context).brightness == Brightness.dark ? c.bg : const Color(0xFFFFFFFF), fontSize: 13, fontWeight: FontWeight.w700)),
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
  Widget build(BuildContext context) => Text(text.toUpperCase(), style: TextStyle(fontFamily: appFont, fontSize: 10.5, letterSpacing: 10.5 * 0.1, color: color ?? OneColors.of(context).muted));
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
  const ProviderButton({super.key, required this.provider, required this.onPressed, this.emphasis = false, this.compact = false});
  final bool compact; // first screen (DC-349): icon and the provider name only, so the three sit in one line
  final String provider; // Google, Microsoft, GitHub
  final bool emphasis; // green border, as on board M02
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;
    // DC-372: Apple's button is black (white in dark mode) with Apple's own wording.
    final apple = provider == 'Apple';
    final ink = apple ? (dark ? OneColors.appleInk : OneColors.appleOn) : c.ink;
    final label = apple ? 'Sign in with Apple' : (compact ? provider : 'Continue with $provider');
    final asset = provider == 'GitHub' && dark ? 'github_dark' : provider.toLowerCase();
    return Semantics(
      button: true,
      label: apple ? label : 'Continue with $provider',
      excludeSemantics: true,
      child: Material(
        color: apple ? (dark ? OneColors.appleOn : OneColors.appleInk) : c.card,
        shape: StadiumBorder(side: apple ? BorderSide.none : BorderSide(color: emphasis ? c.green : c.border)),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onPressed,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48, minWidth: double.infinity),
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: compact ? 8 : 20, vertical: 12),
              child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                apple ? Icon(Icons.apple, size: compact ? 20 : 22, color: ink) : Image.asset('assets/brand/$asset.png', width: compact ? 18 : 22, height: compact ? 18 : 22),
                SizedBox(width: compact ? 6 : 12),
                Text(label, style: TextStyle(fontFamily: appFont, fontSize: 13, fontWeight: FontWeight.w600, letterSpacing: 0, color: ink)),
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
          Text(labelOf(value), style: TextStyle(fontFamily: appFont, fontSize: 15, fontWeight: FontWeight.w400, letterSpacing: 0, color: c.ink)),
          Text('▾', style: TextStyle(fontFamily: appFont, color: c.muted)),
        ]),
      ),
    );
  }
}

/// The 56 high top bar of the inner phone screens (boards M02, M06): white, bottom border, back arrow in a 44 box nudged 10 left, title 18/600.
class OneTopBar extends StatelessWidget {
  const OneTopBar({super.key, required this.title, required this.onBack, this.trailing});
  final String title;
  final VoidCallback onBack;
  final Widget? trailing; // board M10: the bell on the right

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Container(
      height: 56,
      padding: const EdgeInsets.symmetric(horizontal: 16),
      decoration: BoxDecoration(color: c.card, border: Border(bottom: BorderSide(color: c.border))),
      child: Row(children: [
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
                  onTap: onBack,
                  radius: 22,
                  child: SizedBox(width: 44, height: 44, child: Center(child: OneIcon(OneIconShape.back, size: 22, color: c.ink))),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(width: 8),
        Expanded(child: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600, letterSpacing: -0.18))),
        trailing ?? const SizedBox(width: 34),
      ]),
    );
  }
}

enum PillTone { green, blue, amber, red, neutral }

/// Small status chip (DESIGN-SPEC section 4): mono 11, letter-spacing .03em, padding 4 x 10, fully round.
class OnePill extends StatelessWidget {
  const OnePill(this.text, {super.key, this.tone = PillTone.neutral});
  final String text;
  final PillTone tone;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final (fg, bg) = switch (tone) {
      PillTone.green => (c.green, c.greenWash),
      PillTone.blue => (c.blue, c.blueWash),
      PillTone.amber => (c.amber, c.amberWash),
      PillTone.red => (c.red, c.redWash),
      PillTone.neutral => (c.muted, c.track),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Text(text, style: TextStyle(fontFamily: appFont, fontSize: 11, letterSpacing: 11 * 0.03, color: fg)),
    );
  }
}

/// The bell in the top bar (boards M08 to M12): the red count badge of board M09 and a tap that opens Notifications (M13).
class OneBell extends ConsumerWidget {
  const OneBell({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final n = ref.watch(notificationsProvider).value?.count ?? 0;
    return Transform.translate(
      offset: const Offset(10, 0),
      child: Semantics(
        button: true,
        label: n > 0 ? 'Notifications, $n new' : 'Notifications',
        excludeSemantics: true,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: ref.read(bellTapProvider.notifier).tap,
          child: SizedBox(
            width: 44,
            height: 44,
            child: Stack(alignment: Alignment.center, children: [
              OneIcon(OneIconShape.bell, size: 22, color: c.ink),
              if (n > 0)
                Positioned(
                  top: 8,
                  right: 8,
                  child: Container(
                    constraints: const BoxConstraints(minWidth: 16),
                    height: 16,
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: c.red, borderRadius: BorderRadius.circular(999)),
                    child: Text(n > 9 ? '9+' : '$n', style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w600, color: Color(0xFFFFFFFF), height: 1)),
                  ),
                ),
            ]),
          ),
        ),
      ),
    );
  }
}

/// The 8 high progress bar of boards M14 to M17: track behind, green fill, radius 99.
class OneMeter extends StatelessWidget {
  const OneMeter(this.percent, {super.key});
  final int percent;
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Semantics(
      value: '$percent%',
      child: Container(
        height: 8,
        margin: const EdgeInsets.symmetric(vertical: 8),
        decoration: BoxDecoration(color: c.track, borderRadius: BorderRadius.circular(99)),
        alignment: Alignment.centerLeft,
        child: FractionallySizedBox(widthFactor: (percent.clamp(0, 100)) / 100, child: Container(decoration: BoxDecoration(color: c.greenFill, borderRadius: BorderRadius.circular(99)))),
      ),
    );
  }
}

/// The result of a save, shown over the bottom of the screen so it is seen wherever the page is scrolled (DC-375). Draws nothing in place.
class SavedNotice extends StatefulWidget {
  const SavedNotice(this.message, {super.key});
  final String message;

  @override
  State<SavedNotice> createState() => _SavedNoticeState();
}

class _SavedNoticeState extends State<SavedNotice> {
  @override
  void initState() {
    super.initState();
    _show();
  }

  @override
  void didUpdateWidget(SavedNotice old) {
    super.didUpdateWidget(old);
    if (old.message != widget.message) _show();
  }

  void _show() => WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        final c = OneColors.of(context);
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(SnackBar(
            behavior: SnackBarBehavior.floating,
            backgroundColor: c.ink,
            duration: const Duration(seconds: 5),
            content: Text(widget.message, style: TextStyle(fontSize: 14, height: 1.4, color: c.card)),
          ));
      });

  @override
  Widget build(BuildContext context) => const SizedBox.shrink();
}

/// The tabs under a section title: all equal, all on screen, the chosen one marked (DC-376).
class OneTabs extends StatelessWidget {
  const OneTabs({super.key, required this.labels, required this.selected, required this.onPick, this.offWeight = FontWeight.w600});
  final List<String> labels;
  final int selected;
  final ValueChanged<int> onPick;
  final FontWeight offWeight;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(color: c.card, border: Border.all(color: c.border), borderRadius: BorderRadius.circular(999)),
      child: Row(children: [
        for (var i = 0; i < labels.length; i++)
          Expanded(
            child: Semantics(
              button: true,
              selected: i == selected,
              child: GestureDetector(
                key: ValueKey('tab-${labels[i]}'),
                behavior: HitTestBehavior.opaque,
                onTap: () => onPick(i),
                child: Container(
                  alignment: Alignment.center,
                  padding: const EdgeInsets.symmetric(vertical: 9),
                  decoration: BoxDecoration(color: i == selected ? c.greenWash : null, border: Border.all(color: i == selected ? c.green : c.card.withValues(alpha: 0)), borderRadius: BorderRadius.circular(999)),
                  child: FittedBox(fit: BoxFit.scaleDown, child: Text(labels[i], style: TextStyle(fontFamily: appFont, fontSize: 13, fontWeight: i == selected ? FontWeight.w600 : offWeight, letterSpacing: 0, color: i == selected ? c.green : c.muted))),
                ),
              ),
            ),
          ),
      ]),
    );
  }
}

/// A section's title and tabs, which stay in place while the section scrolls (DC-376).
class TabHeader extends StatelessWidget {
  const TabHeader({super.key, required this.title, required this.tabs});
  final String title;
  final Widget tabs;

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        color: OneColors.of(context).bg,
        padding: const EdgeInsets.fromLTRB(pagePadding, 14, pagePadding, 10),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(title, style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
          const SizedBox(height: 10),
          tabs,
        ]),
      );
}

/// Save and what it answers with, kept at the bottom of a form so it is never hunted for (DC-377). Sits above the keyboard.
class SaveBar extends StatelessWidget {
  const SaveBar({super.key, required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(pagePadding, 12, pagePadding, 12),
      decoration: BoxDecoration(color: c.card, border: Border(top: BorderSide(color: c.border))),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: children),
    );
  }
}
