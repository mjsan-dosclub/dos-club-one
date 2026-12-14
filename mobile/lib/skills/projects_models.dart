import 'skill_levels_models.dart' show CatalogSkill;

/// Projects edited on the phone (DC-314): the same fields and limits as the web's Projects section.
class ProjectType {
  const ProjectType({required this.value, required this.label});
  final String value, label;
}

class ProjectItem {
  const ProjectItem({required this.id, required this.title, required this.description, required this.url, required this.skillCodes, required this.projectType, required this.role, required this.startMonth, required this.endMonth});
  final String id, title, description, projectType;
  final String? url, role, startMonth, endMonth; // months are "YYYY-MM"
  final List<String> skillCodes;
}

class ProjectsData {
  const ProjectsData({required this.items, required this.types, required this.catalog, required this.max});
  final List<ProjectItem> items;
  final List<ProjectType> types;
  final List<CatalogSkill> catalog;
  final int max;

  factory ProjectsData.fromJson(Map<String, dynamic> j) => ProjectsData(
        max: j['max'] as int,
        types: [for (final t in j['types'] as List) ProjectType(value: (t as Map<String, dynamic>)['value'] as String, label: t['label'] as String)],
        catalog: [for (final s in j['catalog'] as List) CatalogSkill(code: (s as Map<String, dynamic>)['code'] as String, name: s['name'] as String, category: s['category'] as String)],
        items: [
          for (final p in j['items'] as List)
            ProjectItem(
              id: (p as Map<String, dynamic>)['id'] as String,
              title: p['title'] as String,
              description: p['description'] as String,
              url: p['url'] as String?,
              skillCodes: [for (final c in p['skillCodes'] as List) c as String],
              projectType: p['projectType'] as String,
              role: p['role'] as String?,
              startMonth: p['startMonth'] as String?,
              endMonth: p['endMonth'] as String?,
            ),
        ],
      );

  String typeLabel(String value) => types.firstWhere((t) => t.value == value, orElse: () => const ProjectType(value: '', label: 'Project')).label;
  String skillName(String code) => catalog.firstWhere((c) => c.code == code, orElse: () => CatalogSkill(code: code, name: code, category: '')).name;
}

/// What the student typed. Empty text is sent as empty; the server turns it into "not set", as the web form does.
class ProjectInput {
  const ProjectInput({required this.title, required this.projectType, required this.role, required this.url, required this.startMonth, required this.endMonth, required this.description, required this.skillCodes});
  final String title, projectType, role, url, startMonth, endMonth, description;
  final List<String> skillCodes;
  Map<String, Object?> toJson() => {'title': title, 'projectType': projectType, 'role': role, 'url': url, 'startMonth': startMonth, 'endMonth': endMonth, 'description': description, 'skillCodes': skillCodes};
}
