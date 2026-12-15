import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'theme.dart';
import 'tokens.dart';

/// A form field from board M30: label 13/600 with a red star, the box, then a 12 muted hint (or the red error) 5 below.
class OneField extends StatelessWidget {
  const OneField({super.key, required this.label, required this.child, this.required = false, this.hint, this.error});
  final String label;
  final bool required;
  final String? hint, error;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Padding(
        padding: const EdgeInsets.only(bottom: 6),
        child: Text.rich(TextSpan(
          text: label,
          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
          children: [if (required) TextSpan(text: ' *', style: TextStyle(color: c.red))],
        )),
      ),
      child,
      if (error != null)
        Padding(padding: const EdgeInsets.only(top: 5), child: Text(error!, style: TextStyle(fontSize: 12, color: c.red)))
      else if (hint != null)
        Padding(padding: const EdgeInsets.only(top: 5), child: Text(hint!, style: TextStyle(fontSize: 12, color: c.muted))),
    ]);
  }
}

BoxDecoration _box(OneColors c, {bool locked = false, bool bad = false}) =>
    BoxDecoration(color: locked ? c.bg : c.card, border: Border.all(color: bad ? c.red : c.border), borderRadius: BorderRadius.circular(12));

/// The text box of board M30: min 46 high, radius 12, padding 13/14, text 15.
class OneInput extends StatelessWidget {
  const OneInput({super.key, required this.controller, this.focusNode, this.keyboardType, this.digitsOnly = false, this.maxLength, this.prefix, this.invalid = false, this.semanticsLabel, this.placeholder, this.lines = 1});
  final TextEditingController controller;
  final FocusNode? focusNode;
  final TextInputType? keyboardType;
  final bool digitsOnly;
  final int? maxLength;
  final String? prefix;
  final bool invalid;
  final String? semanticsLabel;
  final String? placeholder; // board M03: "10-digit number"
  final int lines; // more than 1 makes a taller box for longer text (Projects, DC-314)

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Container(
      constraints: const BoxConstraints(minHeight: 46),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      decoration: _box(c, bad: invalid),
      child: Row(children: [
        if (prefix != null) Text('$prefix ', style: TextStyle(fontFamily: appFont, fontSize: 15, fontWeight: FontWeight.w400, letterSpacing: 0, color: c.muted)),
        Expanded(
          child: Semantics(
            label: semanticsLabel,
            child: TextField(
              controller: controller,
              focusNode: focusNode,
              keyboardType: lines > 1 ? TextInputType.multiline : keyboardType,
              minLines: lines,
              maxLines: lines,
              maxLength: maxLength,
              inputFormatters: [if (digitsOnly) FilteringTextInputFormatter.digitsOnly],
              style: TextStyle(fontFamily: appFont, fontSize: 15, fontWeight: FontWeight.w400, letterSpacing: 0, color: c.ink),
              cursorColor: c.green,
              decoration: InputDecoration(isDense: true, isCollapsed: true, border: InputBorder.none, counterText: '', contentPadding: EdgeInsets.zero, hintText: placeholder, hintStyle: TextStyle(fontFamily: appFont, fontSize: 15, fontWeight: FontWeight.w400, letterSpacing: 0, color: c.muted)),
            ),
          ),
        ),
      ]),
    );
  }
}

/// A value shown in the field's place when the phone may not change it (board M30). [locked] is the grey "Locked after you register" look; [arrow] draws the board's small arrow.
class OneReadBox extends StatelessWidget {
  const OneReadBox(this.value, {super.key, this.locked = false, this.arrow = false});
  final String value;
  final bool locked, arrow;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Container(
      width: double.infinity,
      constraints: const BoxConstraints(minHeight: 46),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      decoration: _box(c, locked: locked),
      child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        Expanded(child: Text(value, style: TextStyle(fontFamily: appFont, fontSize: 15, fontWeight: FontWeight.w400, letterSpacing: 0, color: locked ? c.muted : c.ink))),
        if (arrow) Text('▾', style: TextStyle(color: c.muted)),
      ]),
    );
  }
}

/// The check box of board M30: 22 square, radius 7, 1.5 border; text 14 with an optional 12.5 muted line.
class OneCheck extends StatelessWidget {
  const OneCheck({super.key, required this.value, required this.onChanged, required this.label, this.note});
  final bool value;
  final ValueChanged<bool> onChanged;
  final String label;
  final String? note;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Semantics(
      checked: value,
      label: label,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => onChanged(!value),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(
            padding: const EdgeInsets.only(top: 1),
            child: Container(
              width: 22,
              height: 22,
              decoration: BoxDecoration(color: value ? c.greenFill : c.card, border: Border.all(color: value ? c.greenFill : c.checkBorder, width: 1.5), borderRadius: BorderRadius.circular(7)),
              child: value ? const Center(child: Text('✓', style: TextStyle(fontSize: 14, color: Color(0xFFFFFFFF)))) : null,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(label, style: const TextStyle(fontSize: 14, height: 1.45)),
              if (note != null) Text(note!, style: TextStyle(fontSize: 12.5, color: c.muted)),
            ]),
          ),
        ]),
      ),
    );
  }
}

/// A row of single-word choices where one is chosen (Settings Theme). Pill shape, 40 high; the chosen one is green.
/// No board shows it (OQ-288), so sizes follow the pills and fields of M30.
class OneSegmented<T> extends StatelessWidget {
  const OneSegmented({super.key, required this.value, required this.options, required this.labelOf, required this.onChanged});
  final T value;
  final List<T> options;
  final String Function(T) labelOf;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Container(
      height: 40,
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(color: c.bg, border: Border.all(color: c.border), borderRadius: BorderRadius.circular(999)),
      child: Row(children: [
        for (final o in options)
          Expanded(
            child: Semantics(
              button: true,
              selected: o == value,
              label: labelOf(o),
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: () => onChanged(o),
                child: Container(
                  alignment: Alignment.center,
                  decoration: BoxDecoration(color: o == value ? c.greenFill : null, borderRadius: BorderRadius.circular(999)),
                  child: Text(labelOf(o), style: TextStyle(fontFamily: appFont, fontSize: 13.5, fontWeight: FontWeight.w600, letterSpacing: 0, color: o == value ? const Color(0xFFFFFFFF) : c.ink)),
                ),
              ),
            ),
          ),
      ]),
    );
  }
}
