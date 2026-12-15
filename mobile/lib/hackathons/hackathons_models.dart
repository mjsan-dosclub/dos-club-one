/// Boards M18, M20, M24 (Hackathons). The phone reads what the web zing pages show.
class HackCard {
  const HackCard({required this.id, required this.title, required this.organizer, required this.format, required this.formatLabel, required this.regStatus, required this.regLabel, required this.startsOn, required this.endsOn, this.regDeadline, this.city, required this.beginner, required this.saved, required this.reasons});
  final String id, title, organizer, format, formatLabel, regStatus, regLabel, startsOn, endsOn;
  final String? regDeadline, city;
  final bool beginner, saved;
  final List<String> reasons;

  HackCard withSaved(bool v) => HackCard(id: id, title: title, organizer: organizer, format: format, formatLabel: formatLabel, regStatus: regStatus, regLabel: regLabel, startsOn: startsOn, endsOn: endsOn, regDeadline: regDeadline, city: city, beginner: beginner, saved: v, reasons: reasons);

  factory HackCard.fromJson(Map<String, dynamic> j) => HackCard(
        id: j['id'] as String,
        title: j['title'] as String,
        organizer: j['organizer'] as String,
        format: j['format'] as String,
        formatLabel: j['formatLabel'] as String,
        regStatus: j['regStatus'] as String,
        regLabel: j['regLabel'] as String,
        startsOn: j['startsOn'] as String,
        endsOn: j['endsOn'] as String,
        regDeadline: j['regDeadline'] as String?,
        city: j['city'] as String?,
        beginner: j['beginner'] as bool,
        saved: j['saved'] as bool,
        reasons: [for (final r in j['reasons'] as List<dynamic>) r as String],
      );
}

class HackathonsData {
  const HackathonsData({required this.webUrl, required this.interests, required this.picks});
  final String webUrl;
  final List<String> interests;
  final List<HackCard> picks;

  factory HackathonsData.fromJson(Map<String, dynamic> j) => HackathonsData(
        webUrl: j['webUrl'] as String,
        interests: [for (final i in j['interests'] as List<dynamic>) i as String],
        picks: [for (final p in j['picks'] as List<dynamic>) HackCard.fromJson(p as Map<String, dynamic>)],
      );
}

class HackReward {
  const HackReward({required this.label, this.details});
  final String label;
  final String? details;
}

class HackDetail {
  const HackDetail({required this.webUrl, required this.card, required this.officialUrl, required this.place, required this.prize, this.description, required this.rewards, required this.ended});
  final String webUrl, officialUrl, place, prize;
  final HackCard card;
  final String? description;
  final List<HackReward> rewards;
  final bool ended;

  factory HackDetail.fromJson(Map<String, dynamic> j) => HackDetail(
        webUrl: j['webUrl'] as String,
        card: HackCard.fromJson(j['card'] as Map<String, dynamic>),
        officialUrl: j['officialUrl'] as String,
        place: j['place'] as String,
        prize: j['prize'] as String,
        description: j['description'] as String?,
        rewards: [for (final r in j['rewards'] as List<dynamic>) HackReward(label: (r as Map<String, dynamic>)['label'] as String, details: r['details'] as String?)],
        ended: j['ended'] as bool,
      );
}
