/// Headline and summary edited on the phone (DC-320): the same two fields and limits as the web's "Headline & summary".
class AboutData {
  const AboutData({required this.headline, required this.summary, required this.maxHeadline, required this.maxSummary});
  final String? headline, summary;
  final int maxHeadline, maxSummary;

  factory AboutData.fromJson(Map<String, dynamic> j) => AboutData(headline: j['headline'] as String?, summary: j['summary'] as String?, maxHeadline: j['maxHeadline'] as int, maxSummary: j['maxSummary'] as int);
}

/// What the student typed. Empty text is sent as empty; the server turns it into "not set", as the web form does.
class AboutInput {
  const AboutInput({required this.headline, required this.summary});
  final String headline, summary;
  Map<String, Object?> toJson() => {'headline': headline, 'summary': summary};
}
