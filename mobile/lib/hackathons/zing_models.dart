/// Boards M19, M21, M22 and M23 (Hackathons). The phone reads what the web zing pages show; changes stay on the website (DC-304).
List<T> _list<T>(Object? v, T Function(Map<String, dynamic>) f) => [for (final e in (v as List<dynamic>)) f(e as Map<String, dynamic>)];

class TeamEvent {
  const TeamEvent({required this.id, required this.title, required this.startsOn, required this.endsOn, required this.online});
  final String id, title, startsOn, endsOn;
  final bool online;
  factory TeamEvent.fromJson(Map<String, dynamic> j) => TeamEvent(id: j['id'] as String, title: j['title'] as String, startsOn: j['startsOn'] as String, endsOn: j['endsOn'] as String, online: j['online'] as bool);
}

class TeamPick {
  const TeamPick({this.token = '', required this.label, required this.matched, required this.needed, required this.canTake, required this.skills, required this.hackathonCount, this.hackathonLast, required this.clubSessions, required this.sharedInterests});
  final String token, label; // token is the masked id the server accepts for a request (DC-328)
  final int matched, needed, hackathonCount, clubSessions;
  final List<String> canTake, skills, sharedInterests;
  final String? hackathonLast;
  factory TeamPick.fromJson(Map<String, dynamic> j) {
    final e = j['evidence'] as Map<String, dynamic>;
    final h = e['hackathons'] as Map<String, dynamic>;
    return TeamPick(
      token: j['token'] as String? ?? '',
      label: j['label'] as String,
      matched: j['matched'] as int,
      needed: j['needed'] as int,
      canTake: [for (final s in j['canTake'] as List<dynamic>) s as String],
      skills: [for (final s in e['skills'] as List<dynamic>) s as String],
      hackathonCount: h['count'] as int,
      hackathonLast: h['last'] as String?,
      clubSessions: e['clubSessions'] as int,
      sharedInterests: [for (final s in e['sharedInterests'] as List<dynamic>) s as String],
    );
  }
}

class TeamData {
  const TeamData({required this.webUrl, this.event, required this.others, required this.off, required this.total, required this.picks});
  final String webUrl;
  final TeamEvent? event;
  final List<({String id, String title})> others;
  final bool off;
  final int total;
  final List<TeamPick> picks;
  factory TeamData.fromJson(Map<String, dynamic> j) => TeamData(
        webUrl: j['webUrl'] as String,
        event: j['event'] == null ? null : TeamEvent.fromJson(j['event'] as Map<String, dynamic>),
        others: [for (final o in j['others'] as List<dynamic>) (id: (o as Map<String, dynamic>)['id'] as String, title: o['title'] as String)],
        off: j['off'] as bool,
        total: j['total'] as int,
        picks: _list(j['picks'], TeamPick.fromJson),
      );
}

class SentRequest {
  const SentRequest({required this.id, required this.label, required this.hackathon, required this.pending});
  final String id, label, hackathon;
  final bool pending;
}

class ReceivedRequest {
  const ReceivedRequest({required this.id, required this.hackathon, this.role, this.brings, required this.took});
  final String id, hackathon, took;
  final String? role, brings;
}

class Connection {
  const Connection({required this.id, required this.name, this.college, required this.linkedin, required this.github, required this.discord, required this.hackathon});
  final String id, name, linkedin, github, discord, hackathon;
  final String? college;
}

class ConnectData {
  const ConnectData({required this.webUrl, required this.openRequests, required this.perDay, required this.expiryDays, required this.limitReached, required this.openCount, required this.sent, required this.received, required this.connected, this.reportReasons = const []});
  final String webUrl;
  final List<({String key, String label})> reportReasons; // why a request can be reported, from the server
  final int openRequests, perDay, expiryDays, openCount;
  final bool limitReached;
  final List<SentRequest> sent;
  final List<ReceivedRequest> received;
  final List<Connection> connected;
  factory ConnectData.fromJson(Map<String, dynamic> j) {
    final l = j['limits'] as Map<String, dynamic>;
    return ConnectData(
      webUrl: j['webUrl'] as String,
      openRequests: l['openRequests'] as int,
      perDay: l['perDay'] as int,
      expiryDays: l['expiryDays'] as int,
      limitReached: j['limitReached'] as bool,
      openCount: j['openCount'] as int,
      reportReasons: [for (final r in ((j['reportReasons'] as List<dynamic>?) ?? const [])) (key: (r as Map<String, dynamic>)['key'] as String, label: r['label'] as String)],
      sent: _list(j['sent'], (s) => SentRequest(id: s['id'] as String, label: s['label'] as String, hackathon: s['hackathon'] as String, pending: s['pending'] as bool)),
      received: _list(j['received'], (s) => ReceivedRequest(id: s['id'] as String, hackathon: s['hackathon'] as String, role: s['role'] as String?, brings: s['brings'] as String?, took: s['took'] as String)),
      connected: _list(j['connected'], (s) => Connection(id: s['id'] as String, name: s['name'] as String, college: s['college'] as String?, linkedin: s['linkedin'] as String, github: s['github'] as String, discord: s['discord'] as String, hackathon: s['hackathon'] as String)),
    );
  }
}

class SavedHack {
  const SavedHack({required this.id, required this.title, required this.formatLabel, required this.regStatus, required this.regLabel, required this.startsOn, required this.ended});
  final String id, title, formatLabel, regStatus, regLabel, startsOn;
  final bool ended;
}

class InterestChip {
  const InterestChip({required this.id, required this.name, required this.on});
  final String id, name;
  final bool on;
}

class InterestGroup {
  const InterestGroup({required this.label, required this.items});
  final String label;
  final List<InterestChip> items;
}

List<InterestGroup> _groups(Object? v) => _list(v, (g) => InterestGroup(label: g['label'] as String, items: _list(g['items'], (i) => InterestChip(id: i['id'] as String, name: i['name'] as String, on: i['on'] as bool))));

class SavedData {
  const SavedData({required this.webUrl, required this.saved, required this.interests, required this.alerts});
  final String webUrl;
  final List<SavedHack> saved;
  final List<InterestGroup> interests;
  final Map<String, bool> alerts;
  factory SavedData.fromJson(Map<String, dynamic> j) => SavedData(
        webUrl: j['webUrl'] as String,
        saved: _list(j['saved'], (s) => SavedHack(id: s['id'] as String, title: s['title'] as String, formatLabel: s['formatLabel'] as String, regStatus: s['regStatus'] as String, regLabel: s['regLabel'] as String, startsOn: s['startsOn'] as String, ended: s['ended'] as bool)),
        interests: _groups(j['interests']),
        alerts: {for (final a in j['alerts'] as List<dynamic>) (a as Map<String, dynamic>)['key'] as String: a['on'] as bool},
      );
}

class ZingProfileData {
  const ZingProfileData({required this.webUrl, required this.interests, required this.skills, required this.tech, required this.rolesHave, required this.rolesLearn, required this.contribution, required this.city, this.travel, required this.travelOptions, required this.linkedin, required this.github, required this.discord, required this.useAnswers, required this.showCard});
  final String webUrl, skills, tech, rolesHave, rolesLearn, contribution, city, linkedin, github, discord;
  final String? travel;
  final List<InterestGroup> interests;
  final List<({String key, String label})> travelOptions;
  final bool useAnswers, showCard;

  ZingProfileData withConsent({bool? useAnswers, bool? showCard}) => ZingProfileData(
        webUrl: webUrl, interests: interests, skills: skills, tech: tech, rolesHave: rolesHave, rolesLearn: rolesLearn, contribution: contribution, city: city, travel: travel, travelOptions: travelOptions,
        linkedin: linkedin, github: github, discord: discord, useAnswers: useAnswers ?? this.useAnswers, showCard: showCard ?? this.showCard);

  factory ZingProfileData.fromJson(Map<String, dynamic> j) => ZingProfileData(
        webUrl: j['webUrl'] as String,
        interests: _groups(j['interests']),
        skills: j['skills'] as String,
        tech: j['tech'] as String,
        rolesHave: j['rolesHave'] as String,
        rolesLearn: j['rolesLearn'] as String,
        contribution: j['contribution'] as String,
        city: j['city'] as String,
        travel: j['travel'] as String?,
        travelOptions: [for (final t in j['travelOptions'] as List<dynamic>) (key: (t as Map<String, dynamic>)['key'] as String, label: t['label'] as String)],
        linkedin: j['linkedin'] as String,
        github: j['github'] as String,
        discord: j['discord'] as String,
        useAnswers: j['useAnswers'] as bool,
        showCard: j['showCard'] as bool,
      );
}

/// What the phone sends to save the Zing profile (DC-337). The two privacy switches are not sent: the server keeps what is saved.
class ZingProfileInput {
  const ZingProfileInput({required this.interestIds, required this.skills, required this.tech, required this.rolesHave, required this.rolesLearn, required this.contribution, required this.city, required this.travel, required this.linkedin, required this.github, required this.discord});
  final List<String> interestIds;
  final String skills, tech, rolesHave, rolesLearn, contribution, city, linkedin, github, discord;
  final String? travel;
  Map<String, dynamic> toJson() => {
        'interestIds': interestIds,
        'skills': skills,
        'tech': tech,
        'rolesHave': rolesHave,
        'rolesLearn': rolesLearn,
        'contribution': contribution,
        'city': city,
        'travel': ?travel,
        'linkedin': linkedin,
        'github': github,
        'discord': discord,
      };
}
