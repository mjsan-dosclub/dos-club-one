import 'education_models.dart' show NamedValue;

/// One language the student knows (DC-319): the same three ticks as the web.
class LanguageEntry {
  const LanguageEntry({required this.name, required this.read, required this.write, required this.speak});
  final String name;
  final bool read, write, speak;
  Map<String, Object?> toJson() => {'name': name, 'read': read, 'write': write, 'speak': speak};
}

/// Personal details edited on the phone (DC-319): the same fields as the web's Personal details section.
class PersonalData {
  const PersonalData({required this.genders, required this.records, required this.gender, required this.dateOfBirth, required this.city, required this.state, required this.hometown, required this.languages});
  final List<NamedValue> genders;
  final List<NamedValue> records; // DOS Club's records, in the web's order: Name, Email, Mobile, College, Degree, Graduating (value shown as text)
  final String? gender, dateOfBirth, city, state, hometown; // the date is "YYYY-MM-DD"
  final List<LanguageEntry> languages;

  factory PersonalData.fromJson(Map<String, dynamic> j) {
    final r = j['records'] as Map<String, dynamic>;
    final p = j['personal'] as Map<String, dynamic>;
    const labels = [('name', 'Name'), ('email', 'Email'), ('mobile', 'Mobile'), ('college', 'College'), ('degree', 'Degree'), ('graduating', 'Graduating')];
    return PersonalData(
      genders: [for (final g in j['genders'] as List) NamedValue(value: (g as Map<String, dynamic>)['value'] as String, label: g['label'] as String)],
      records: [for (final (key, label) in labels) NamedValue(value: '${r[key] ?? ''}', label: label)],
      gender: p['gender'] as String?,
      dateOfBirth: p['dateOfBirth'] as String?,
      city: p['city'] as String?,
      state: p['state'] as String?,
      hometown: p['hometown'] as String?,
      languages: [for (final l in p['languages'] as List) LanguageEntry(name: (l as Map<String, dynamic>)['name'] as String, read: l['read'] as bool, write: l['write'] as bool, speak: l['speak'] as bool)],
    );
  }

  String genderLabel(String v) => v.isEmpty ? 'Not specified' : genders.firstWhere((g) => g.value == v, orElse: () => NamedValue(value: v, label: v)).label;
}

/// What the student typed. Empty text is sent as empty; the server turns it into "not set", as the web form does.
class PersonalInput {
  const PersonalInput({required this.gender, required this.dateOfBirth, required this.city, required this.state, required this.hometown, required this.languages});
  final String gender, dateOfBirth, city, state, hometown;
  final List<LanguageEntry> languages;
  Map<String, Object?> toJson() => {'gender': gender, 'dateOfBirth': dateOfBirth, 'city': city, 'state': state, 'hometown': hometown, 'languages': [for (final l in languages) l.toJson()]};
}
