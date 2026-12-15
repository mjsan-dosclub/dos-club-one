/// Skills with levels edited on the phone (DC-313). The student sets their own level 0 to 6; a verified level is shown and never changed here.
class LevelName {
  const LevelName({required this.n, required this.name});
  final int n;
  final String name;
}

class MySkill {
  const MySkill({required this.code, required this.name, required this.self, required this.verified});
  final String code, name;
  final int self;
  final int? verified;
}

class CatalogSkill {
  const CatalogSkill({required this.code, required this.name, required this.category});
  final String code, name, category;
}

class SkillLevelsData {
  const SkillLevelsData({required this.levels, required this.skills, required this.catalog});
  final List<LevelName> levels;
  final List<MySkill> skills;
  final List<CatalogSkill> catalog;

  factory SkillLevelsData.fromJson(Map<String, dynamic> j) => SkillLevelsData(
        levels: [for (final l in j['levels'] as List) LevelName(n: (l as Map<String, dynamic>)['n'] as int, name: l['name'] as String)],
        skills: [for (final s in j['skills'] as List) MySkill(code: (s as Map<String, dynamic>)['code'] as String, name: s['name'] as String, self: s['self'] as int, verified: s['verified'] as int?)],
        catalog: [for (final s in j['catalog'] as List) CatalogSkill(code: (s as Map<String, dynamic>)['code'] as String, name: s['name'] as String, category: s['category'] as String)],
      );

  /// "Level 3 name", or "None yet" for 0, as the web's level picker reads.
  String levelName(int n) => n == 0 ? 'None yet' : levels.firstWhere((l) => l.n == n, orElse: () => LevelName(n: n, name: 'L$n')).name;
}
