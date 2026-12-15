/// `/api/mobile/skills` for boards M14 to M17 (DC-300).
class SkillTarget {
  const SkillTarget({required this.name, required this.percent, required this.met, required this.total, required this.gaps});
  final String name;
  final int percent, met, total, gaps;
  factory SkillTarget.fromJson(Map<String, dynamic> j) => SkillTarget(name: j['name'] as String, percent: (j['percent'] as num).toInt(), met: (j['met'] as num).toInt(), total: (j['total'] as num).toInt(), gaps: (j['gaps'] as num).toInt());
}

class SkillLine {
  const SkillLine({required this.name, required this.level});
  final String name;
  final String? level; // null: required by the target role but not added
  factory SkillLine.fromJson(Map<String, dynamic> j) => SkillLine(name: j['name'] as String, level: j['level'] as String?);
}

class Suggestion {
  const Suggestion({required this.title, required this.body});
  final String title, body;
  factory Suggestion.fromJson(Map<String, dynamic> j) => Suggestion(title: j['title'] as String, body: j['body'] as String);
}

class ProfileRow {
  const ProfileRow({required this.id, required this.title, required this.sub, required this.percent, required this.count, required this.verb});
  final String id, title, sub, verb;
  final int percent;
  final int? count;
  factory ProfileRow.fromJson(Map<String, dynamic> j) => ProfileRow(id: j['id'] as String, title: j['title'] as String, sub: j['sub'] as String, percent: (j['percent'] as num).toInt(), count: (j['count'] as num?)?.toInt(), verb: j['verb'] as String);
}

class GapLine {
  const GapLine({required this.name, required this.needed, required this.you, this.code = '', this.neededLevel = 0, this.youLevel = 0});
  final String name, needed, code;
  final String? you;
  final int neededLevel, youLevel; // 0 = none yet; the level numbers behind [needed] and [you]
  factory GapLine.fromJson(Map<String, dynamic> j) => GapLine(name: j['name'] as String, needed: j['needed'] as String, you: j['you'] as String?, code: j['code'] as String? ?? '', neededLevel: (j['neededLevel'] as num?)?.toInt() ?? 0, youLevel: (j['youLevel'] as num?)?.toInt() ?? 0);
}

/// A skill level and its name, from the career data (1 to 6).
class CareerLevel {
  const CareerLevel({required this.n, required this.name});
  final int n;
  final String name;
}

class RoadStep {
  const RoadStep({required this.text, required this.done});
  final String text;
  final bool done;
  factory RoadStep.fromJson(Map<String, dynamic> j) => RoadStep(text: j['text'] as String, done: j['done'] as bool);
}

class PlanSession {
  const PlanSession({required this.id, required this.episode, required this.title});
  final int id;
  final int? episode;
  final String? title;
  factory PlanSession.fromJson(Map<String, dynamic> j) => PlanSession(id: (j['id'] as num).toInt(), episode: (j['episode'] as num?)?.toInt(), title: j['title'] as String?);
}

class WeekReport {
  const WeekReport({required this.weekNo, required this.state, required this.due, required this.feedback});
  final int weekNo;
  final String state; // accepted | submitted | revision | missing | upcoming
  final String? due, feedback;
  factory WeekReport.fromJson(Map<String, dynamic> j) => WeekReport(weekNo: (j['weekNo'] as num).toInt(), state: j['state'] as String, due: j['due'] as String?, feedback: j['feedback'] as String?);
}

class InternshipItem {
  const InternshipItem({this.id = '', required this.title, required this.company, required this.mentor, required this.week, required this.weeks, required this.startDate, required this.reports});
  final String id, title, company; // id is the assignment the weekly report goes to
  final String? mentor, startDate;
  final int week, weeks;
  final List<WeekReport> reports;
  factory InternshipItem.fromJson(Map<String, dynamic> j) => InternshipItem(
        id: j['id'] as String? ?? '',
        title: j['title'] as String,
        company: j['company'] as String,
        mentor: j['mentor'] as String?,
        week: (j['week'] as num).toInt(),
        weeks: (j['weeks'] as num).toInt(),
        startDate: j['startDate'] as String?,
        reports: [for (final r in (j['weeklyReports'] as List)) WeekReport.fromJson(r as Map<String, dynamic>)],
      );
}

class SkillsData {
  const SkillsData({required this.webUrl, required this.newRoles, required this.suggested, required this.target, required this.mySkills, required this.completeness, required this.sections, required this.gaps, this.levels = const [], required this.roadmap, required this.sessions, required this.internships});
  final String webUrl;
  final int newRoles, completeness;
  final List<Suggestion> suggested;
  final SkillTarget? target;
  final List<SkillLine> mySkills;
  final List<ProfileRow> sections;
  final List<GapLine> gaps;
  final List<CareerLevel> levels;
  final List<RoadStep> roadmap;
  final List<PlanSession> sessions;
  final List<InternshipItem> internships;

  factory SkillsData.fromJson(Map<String, dynamic> j) {
    final career = j['career'] as Map<String, dynamic>;
    return SkillsData(
      webUrl: j['webUrl'] as String,
      newRoles: (j['newRoles'] as num).toInt(),
      suggested: [for (final s in (j['suggested'] as List)) Suggestion.fromJson(s as Map<String, dynamic>)],
      target: j['target'] == null ? null : SkillTarget.fromJson(j['target'] as Map<String, dynamic>),
      mySkills: [for (final s in (j['mySkills'] as List)) SkillLine.fromJson(s as Map<String, dynamic>)],
      completeness: (j['completeness'] as num).toInt(),
      sections: [for (final s in (j['sections'] as List)) ProfileRow.fromJson(s as Map<String, dynamic>)],
      gaps: [for (final s in (career['gaps'] as List)) GapLine.fromJson(s as Map<String, dynamic>)],
      levels: [for (final l in ((career['levels'] as List?) ?? const [])) CareerLevel(n: ((l as Map<String, dynamic>)['n'] as num).toInt(), name: l['name'] as String)],
      roadmap: [for (final s in (career['roadmap'] as List)) RoadStep.fromJson(s as Map<String, dynamic>)],
      sessions: [for (final s in (career['sessions'] as List)) PlanSession.fromJson(s as Map<String, dynamic>)],
      internships: [for (final s in (j['internships'] as List)) InternshipItem.fromJson(s as Map<String, dynamic>)],
    );
  }
}
