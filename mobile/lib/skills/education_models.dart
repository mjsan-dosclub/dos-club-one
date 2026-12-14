/// Education edited on the phone (DC-315): the same fields and limits as the web's Education section.
class NamedValue {
  const NamedValue({required this.value, required this.label});
  final String value, label;
}

class EducationItem {
  const EducationItem({required this.id, required this.level, required this.institution, required this.board, required this.course, required this.specialization, required this.medium, required this.startYear, required this.endYear, required this.ongoing, required this.gradingSystem, required this.score});
  final String id, level, institution, gradingSystem;
  final String? board, course, specialization, medium;
  final int? startYear, endYear;
  final bool ongoing;
  final double? score;
}

class EducationData {
  const EducationData({required this.items, required this.levels, required this.gradings, required this.max});
  final List<EducationItem> items;
  final List<NamedValue> levels, gradings;
  final int max;

  factory EducationData.fromJson(Map<String, dynamic> j) => EducationData(
        max: j['max'] as int,
        levels: [for (final t in j['levels'] as List) NamedValue(value: (t as Map<String, dynamic>)['value'] as String, label: t['label'] as String)],
        gradings: [for (final t in j['gradings'] as List) NamedValue(value: (t as Map<String, dynamic>)['value'] as String, label: t['label'] as String)],
        items: [
          for (final e in j['items'] as List)
            EducationItem(
              id: (e as Map<String, dynamic>)['id'] as String,
              level: e['level'] as String,
              institution: e['institution'] as String,
              board: e['board'] as String?,
              course: e['course'] as String?,
              specialization: e['specialization'] as String?,
              medium: e['medium'] as String?,
              startYear: e['startYear'] as int?,
              endYear: e['endYear'] as int?,
              ongoing: e['ongoing'] as bool,
              gradingSystem: e['gradingSystem'] as String,
              score: (e['score'] as num?)?.toDouble(),
            ),
        ],
      );

  String levelLabel(String v) => levels.firstWhere((t) => t.value == v, orElse: () => const NamedValue(value: '', label: 'Education')).label;
  String gradingLabel(String v) => gradings.firstWhere((t) => t.value == v, orElse: () => NamedValue(value: v, label: v)).label;

  /// The web's list lines: "Class 12 · School" then "course · specialisation · board · Ongoing or end year · 91.5%".
  String line1(EducationItem e) => '${levelLabel(e.level)} · ${e.institution}';
  String line2(EducationItem e) {
    final parts = [e.course, e.specialization, e.board].where((s) => s != null && s.isNotEmpty).join(' · ');
    final when = e.endYear != null || e.ongoing ? ' · ${e.ongoing ? 'Ongoing' : e.endYear}' : '';
    final unit = e.gradingSystem == 'PERCENTAGE' ? '%' : (e.gradingSystem == 'CGPA_10' ? '/10' : (e.gradingSystem == 'CGPA_4' ? '/4' : ''));
    final sc = e.score != null ? ' · ${e.score! % 1 == 0 ? e.score!.toInt() : e.score}$unit' : '';
    return '$parts$when$sc';
  }
}

/// What the student typed. Empty text is sent as empty; the server turns it into "not set", as the web form does.
class EducationInput {
  const EducationInput({required this.level, required this.institution, required this.board, required this.course, required this.specialization, required this.medium, required this.startYear, required this.endYear, required this.ongoing, required this.gradingSystem, required this.score});
  final String level, institution, board, course, specialization, medium, startYear, endYear, gradingSystem, score;
  final bool ongoing;
  Map<String, Object?> toJson() => {'level': level, 'institution': institution, 'board': board, 'course': course, 'specialization': specialization, 'medium': medium, 'startYear': startYear, 'endYear': endYear, 'ongoing': ongoing, 'gradingSystem': gradingSystem, 'score': score};
}
