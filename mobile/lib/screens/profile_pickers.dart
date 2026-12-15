import '../core/format.dart';
import 'package:material_ui/material_ui.dart';

import '../core/fields.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/skill_levels_models.dart' show CatalogSkill;

const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec']; // as the web writes them (en-IN)

/// "Jun 2026", from "2026-06"; empty when not set.
String fmtMonth(String? m) {
  if (m == null || !RegExp(r'^\d{4}-\d{2}$').hasMatch(m)) return '';
  return '${monthNames[int.parse(m.substring(5)) - 1]} ${m.substring(0, 4)}';
}

/// "Jun 2026 – Sep 2026", or "Jun 2026 – Present" while ongoing (the web's wording).
String monthRange(String? start, String? end) => '${fmtMonth(start)}${start != null ? ' – ' : ''}${end != null ? fmtMonth(end) : (start != null ? 'Present' : '')}';

/// "Jun 2026", from "2026-06-15"; empty when not set (the web's certification dates).
String fmtDay(String? d) => d != null && d.length >= 7 ? fmtMonth(d.substring(0, 7)) : '';

/// "YYYY-MM-DD" when day, month and year are all chosen, '' when none is, and null when only some are (the screen then asks for all three).
String? dayValue(String day, String month, String year) {
  if (day.isEmpty && month.isEmpty && year.isEmpty) return '';
  if (day.isEmpty || month.isEmpty || year.isEmpty) return null;
  return '$year-$month-$day';
}

/// "YYYY-MM" when both are chosen; a half-chosen month is sent as it is so the server answers "Use month and year".
String monthValue(String month, String year) => month.isEmpty && year.isEmpty ? '' : '$year-$month';

/// A month and a year chosen from two lists (DC-314, DC-316). [month] is "01".."12" and [year] a year, or '' when not set.
/// [minMonth] and [maxMonth] ("YYYY-MM") limit the lists (DC-323): years outside them are not offered, and in the first or last year only the allowed months are.
/// A month that is no longer allowed after the year changes is cleared.
class MonthPick extends StatelessWidget {
  const MonthPick({super.key, required this.label, required this.month, required this.year, required this.onChanged, this.required = false, this.error, this.minMonth, this.maxMonth});
  final String label;
  final String month, year;
  final bool required;
  final String? error;
  final String? minMonth, maxMonth;
  final void Function(String month, String year) onChanged;

  static int _y(String? ym) => ym == null ? 0 : int.parse(ym.substring(0, 4));
  static int _m(String? ym) => ym == null ? 0 : int.parse(ym.substring(5, 7));

  /// The months allowed in [y]: all twelve unless [y] is the first or last year of the limits.
  List<String> monthsFor(String y) {
    final yy = int.tryParse(y);
    var lo = 1, hi = 12;
    if (yy != null && minMonth != null && yy == _y(minMonth)) lo = _m(minMonth);
    if (yy != null && maxMonth != null && yy == _y(maxMonth)) hi = _m(maxMonth);
    return [for (var i = lo; i <= hi; i++) i.toString().padLeft(2, '0')];
  }

  @override
  Widget build(BuildContext context) {
    final top = maxMonth == null ? 2040 : _y(maxMonth), bottom = minMonth == null ? 1990 : _y(minMonth);
    final years = [for (var v = top; v >= bottom; v--) '$v'];
    final months = monthsFor(year);
    return OneField(
      label: label,
      required: required,
      error: error,
      child: Row(children: [
        Expanded(child: OneSelect<String>(value: months.contains(month) ? month : '', options: ['', ...months], labelOf: (v) => v.isEmpty ? 'Month' : monthNames[int.parse(v) - 1], onChanged: (v) => onChanged(v, year))),
        const SizedBox(width: 10),
        Expanded(child: OneSelect<String>(value: years.contains(year) ? year : '', options: ['', ...years], labelOf: (v) => v.isEmpty ? 'Year' : v, onChanged: (v) => onChanged(monthsFor(v).contains(month) ? month : '', v))),
      ]),
    );
  }
}

/// Years from this year in India back to 1990, newest first: for dates that cannot be in the future (DC-323).
List<String> pastYears() => [for (var v = istNow().year; v >= 1990; v--) '$v'];

/// A day, month and year chosen from three lists (DC-317). Each is '' when not set; [month] and [day] are two digits.
class DatePick extends StatelessWidget {
  const DatePick({super.key, required this.label, required this.day, required this.month, required this.year, required this.onChanged, this.error, this.yearList});
  final String label;
  final String day, month, year;
  final String? error;
  final List<String>? yearList; // the years to choose from; 2040 down to 1990 when not given
  final void Function(String day, String month, String year) onChanged;

  @override
  Widget build(BuildContext context) {
    final years = yearList ?? [for (var v = 2040; v >= 1990; v--) '$v'];
    return OneField(
      label: label,
      error: error,
      child: Row(children: [
        Expanded(child: OneSelect<String>(value: day, options: ['', for (var i = 1; i <= 31; i++) i.toString().padLeft(2, '0')], labelOf: (v) => v.isEmpty ? 'Day' : '${int.parse(v)}', onChanged: (v) => onChanged(v, month, year))),
        const SizedBox(width: 8),
        Expanded(child: OneSelect<String>(value: month, options: ['', for (var i = 1; i <= 12; i++) i.toString().padLeft(2, '0')], labelOf: (v) => v.isEmpty ? 'Month' : monthNames[int.parse(v) - 1], onChanged: (v) => onChanged(day, v, year))),
        const SizedBox(width: 8),
        Expanded(child: OneSelect<String>(value: year, options: ['', ...years], labelOf: (v) => v.isEmpty ? 'Year' : v, onChanged: (v) => onChanged(day, month, v))),
      ]),
    );
  }
}

/// Pick up to [max] skills by searching the catalog; chosen skills show as names with a cross to remove them (DC-314, DC-316).
class SkillPicker extends StatefulWidget {
  const SkillPicker({super.key, required this.label, required this.catalog, required this.selected, required this.onChanged, this.max = 10, this.error});
  final String label;
  final List<CatalogSkill> catalog;
  final List<String> selected;
  final int max;
  final String? error;
  final ValueChanged<List<String>> onChanged;
  @override
  State<SkillPicker> createState() => _SkillPickerState();
}

class _SkillPickerState extends State<SkillPicker> {
  final _search = TextEditingController();

  @override
  void initState() {
    super.initState();
    _search.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final q = _search.text.trim().toLowerCase();
    final matches = q.isEmpty ? <CatalogSkill>[] : widget.catalog.where((s) => !widget.selected.contains(s.code) && (s.name.toLowerCase().contains(q) || s.code.toLowerCase() == q)).take(6).toList();
    String nameOf(String code) => widget.catalog.firstWhere((s) => s.code == code, orElse: () => CatalogSkill(code: code, name: code, category: '')).name;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      OneField(label: widget.label, error: widget.error, child: OneInput(controller: _search, placeholder: 'Search, e.g. Python', semanticsLabel: 'Search skills')),
      if (widget.selected.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Wrap(spacing: 8, runSpacing: 6, children: [
            for (final code in widget.selected) GestureDetector(onTap: () => widget.onChanged([...widget.selected]..remove(code)), child: Text('${nameOf(code)} ✕', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: c.blue))),
          ]),
        ),
      if (q.isNotEmpty && matches.isEmpty) Padding(padding: const EdgeInsets.only(top: 8), child: Text('No skill matches "${_search.text.trim()}". Try another word.', style: TextStyle(fontSize: 13, color: c.muted))),
      for (final m in matches)
        GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () {
            if (widget.selected.length < widget.max) widget.onChanged([...widget.selected, m.code]);
            _search.clear();
          },
          child: Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Text.rich(TextSpan(children: [TextSpan(text: m.name, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600)), TextSpan(text: '  ${m.category}', style: TextStyle(fontSize: 12.5, color: c.muted))]))),
        ),
    ]);
  }
}
