import 'education_models.dart' show NamedValue;
import 'skill_levels_models.dart' show CatalogSkill;

/// Internships edited on the phone (DC-316): the same fields and limits as the web's Internships section.
class InternshipEntry {
  const InternshipEntry({required this.id, required this.organisation, required this.role, required this.location, required this.workMode, required this.startMonth, required this.endMonth, required this.stipendMonthly, required this.description, required this.skillCodes});
  final String id, organisation, role, startMonth, description;
  final String? location, workMode, endMonth; // months are "YYYY-MM"
  final int? stipendMonthly;
  final List<String> skillCodes;
}

class InternshipsData {
  const InternshipsData({required this.items, required this.workModes, required this.catalog, required this.max});
  final List<InternshipEntry> items;
  final List<NamedValue> workModes;
  final List<CatalogSkill> catalog;
  final int max;

  factory InternshipsData.fromJson(Map<String, dynamic> j) => InternshipsData(
        max: j['max'] as int,
        workModes: [for (final t in j['workModes'] as List) NamedValue(value: (t as Map<String, dynamic>)['value'] as String, label: t['label'] as String)],
        catalog: [for (final s in j['catalog'] as List) CatalogSkill(code: (s as Map<String, dynamic>)['code'] as String, name: s['name'] as String, category: s['category'] as String)],
        items: [
          for (final i in j['items'] as List)
            InternshipEntry(
              id: (i as Map<String, dynamic>)['id'] as String,
              organisation: i['organisation'] as String,
              role: i['role'] as String,
              location: i['location'] as String?,
              workMode: i['workMode'] as String?,
              startMonth: i['startMonth'] as String,
              endMonth: i['endMonth'] as String?,
              stipendMonthly: i['stipendMonthly'] as int?,
              description: i['description'] as String,
              skillCodes: [for (final c in i['skillCodes'] as List) c as String],
            ),
        ],
      );

  String workModeLabel(String v) => v.isEmpty ? 'Not specified' : workModes.firstWhere((t) => t.value == v, orElse: () => NamedValue(value: v, label: v)).label;
  String skillName(String code) => catalog.firstWhere((c) => c.code == code, orElse: () => CatalogSkill(code: code, name: code, category: '')).name;
}

/// What the student typed. Empty text is sent as empty; the server turns it into "not set", as the web form does.
class InternshipInput {
  const InternshipInput({required this.organisation, required this.role, required this.location, required this.workMode, required this.startMonth, required this.endMonth, required this.stipendMonthly, required this.description, required this.skillCodes});
  final String organisation, role, location, workMode, startMonth, endMonth, stipendMonthly, description;
  final List<String> skillCodes;
  Map<String, Object?> toJson() => {'organisation': organisation, 'role': role, 'location': location, 'workMode': workMode, 'startMonth': startMonth, 'endMonth': endMonth, 'stipendMonthly': stipendMonthly, 'description': description, 'skillCodes': skillCodes};
}
