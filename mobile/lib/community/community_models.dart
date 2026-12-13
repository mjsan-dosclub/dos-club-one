/// `/api/mobile/community` for board M12 (DC-297).
class CommunityTip {
  const CommunityTip({required this.text, required this.episode});
  final String text;
  final int? episode;
  factory CommunityTip.fromJson(Map<String, dynamic> j) => CommunityTip(text: j['text'] as String, episode: (j['episode'] as num?)?.toInt());
}

class CommunityAward {
  const CommunityAward({required this.label, required this.name, required this.college});
  final String label, name;
  final String? college;
  factory CommunityAward.fromJson(Map<String, dynamic> j) => CommunityAward(label: j['label'] as String, name: j['name'] as String, college: j['college'] as String?);
}

class CommunityData {
  const CommunityData({required this.tips, required this.hallEpisode, required this.awards});
  final List<CommunityTip> tips;
  final int? hallEpisode;
  final List<CommunityAward> awards;

  factory CommunityData.fromJson(Map<String, dynamic> j) => CommunityData(
        tips: [for (final t in (j['tips'] as List)) CommunityTip.fromJson(t as Map<String, dynamic>)],
        hallEpisode: (j['hallEpisode'] as num?)?.toInt(),
        awards: [for (final a in (j['awards'] as List)) CommunityAward.fromJson(a as Map<String, dynamic>)],
      );
}
