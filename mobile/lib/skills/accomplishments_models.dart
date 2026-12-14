import 'education_models.dart' show NamedValue;

/// Accomplishments edited on the phone (DC-318): the same fields and limits as the web's Accomplishments section.
class AccomplishmentEntry {
  const AccomplishmentEntry({required this.id, required this.type, required this.title, required this.issuer, required this.date, required this.url, required this.description});
  final String id, type, title;
  final String? issuer, date, url, description; // the date is "YYYY-MM-DD"
}

class AccomplishmentsData {
  const AccomplishmentsData({required this.items, required this.types, required this.max});
  final List<AccomplishmentEntry> items;
  final List<NamedValue> types;
  final int max;

  factory AccomplishmentsData.fromJson(Map<String, dynamic> j) => AccomplishmentsData(
        max: j['max'] as int,
        types: [for (final t in j['types'] as List) NamedValue(value: (t as Map<String, dynamic>)['value'] as String, label: t['label'] as String)],
        items: [
          for (final a in j['items'] as List)
            AccomplishmentEntry(id: (a as Map<String, dynamic>)['id'] as String, type: a['type'] as String, title: a['title'] as String, issuer: a['issuer'] as String?, date: a['date'] as String?, url: a['url'] as String?, description: a['description'] as String?),
        ],
      );

  /// "Choose…" while no type is picked (the web's blank option for a required list).
  String typeLabel(String v) => v.isEmpty ? 'Choose…' : types.firstWhere((t) => t.value == v, orElse: () => NamedValue(value: v, label: v)).label;
}

/// What the student typed. Empty text is sent as empty; the server turns it into "not set", as the web form does.
class AccomplishmentInput {
  const AccomplishmentInput({required this.type, required this.title, required this.issuer, required this.date, required this.url, required this.description});
  final String type, title, issuer, date, url, description;
  Map<String, Object?> toJson() => {'type': type, 'title': title, 'issuer': issuer, 'date': date, 'url': url, 'description': description};
}
