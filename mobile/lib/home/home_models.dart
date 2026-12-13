/// What `/api/mobile/home` returns for board M08. Times are ISO instants; the app shows them in India time.
class HomeData {
  const HomeData({required this.name, required this.chapter, required this.next, required this.certificatesReady, required this.recent, this.hasBilling = true});
  final String name;
  final HomeChapter chapter;
  final NextSession? next;
  final int certificatesReady;
  final bool hasBilling; // false for a student whose college pays: no Billing (board M29)
  final List<RecentSession> recent;

  factory HomeData.fromJson(Map<String, dynamic> j) => HomeData(
        name: j['name'] as String,
        chapter: HomeChapter.fromJson(j['chapter'] as Map<String, dynamic>),
        next: j['next'] == null ? null : NextSession.fromJson(j['next'] as Map<String, dynamic>),
        certificatesReady: (j['certificates'] as Map<String, dynamic>)['ready'] as int,
        hasBilling: j['hasBilling'] as bool? ?? true,
        recent: [for (final r in j['recent'] as List<dynamic>) RecentSession.fromJson(r as Map<String, dynamic>)],
      );
}

class HomeChapter {
  const HomeChapter({required this.name, required this.validUntil, required this.week, required this.graceDaysLeft});
  final String name;
  final String? validUntil; // 2027-11-14
  final int week; // 0..52
  final int? graceDaysLeft; // set while the chapter has ended but the 7-day grace still lets the student in

  factory HomeChapter.fromJson(Map<String, dynamic> j) => HomeChapter(name: j['name'] as String, validUntil: j['validUntil'] as String?, week: j['week'] as int, graceDaysLeft: j['graceDaysLeft'] as int?);
}

enum JoinState { before, open, over }

class NextSession {
  const NextSession({required this.id, required this.episode, required this.title, required this.startsAt, required this.mode, required this.registered, required this.canRegister, required this.join, required this.joinOpensAt, required this.joinUrl});
  final int id;
  final int? episode;
  final String? title;
  final String? startsAt;
  final String? mode;
  final bool registered;
  final bool canRegister;
  final JoinState join;
  final String? joinOpensAt;
  final String? joinUrl; // the student's own Zoom link; only when Zoom has issued it

  factory NextSession.fromJson(Map<String, dynamic> j) {
    final join = j['join'] as Map<String, dynamic>;
    return NextSession(
      id: j['id'] as int,
      episode: j['episode'] as int?,
      title: j['title'] as String?,
      startsAt: j['startsAt'] as String?,
      mode: j['mode'] as String?,
      registered: j['registered'] as bool,
      canRegister: j['canRegister'] as bool,
      join: switch (join['state']) { 'open' => JoinState.open, 'over' => JoinState.over, _ => JoinState.before },
      joinOpensAt: join['opensAt'] as String?,
      joinUrl: join['url'] as String?,
    );
  }
}

class RecentSession {
  const RecentSession({required this.id, required this.episode, required this.date, required this.status});
  final int id;
  final int? episode;
  final String date; // 2026-11-27
  final String status; // present, partial, absent, registered, pending

  factory RecentSession.fromJson(Map<String, dynamic> j) => RecentSession(id: j['id'] as int, episode: j['episode'] as int?, date: j['date'] as String, status: j['status'] as String);
}
