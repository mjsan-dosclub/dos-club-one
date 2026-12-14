import 'skill_levels_models.dart' show CatalogSkill;

/// Certifications edited on the phone (DC-317): the same fields and limits as the web's Certifications section.
class CertificationEntry {
  const CertificationEntry({required this.id, required this.name, required this.issuer, required this.issueDate, required this.expiryDate, required this.noExpiry, required this.credentialId, required this.url, required this.skillCodes});
  final String id, name, issuer;
  final String? issueDate, expiryDate, credentialId, url; // dates are "YYYY-MM-DD"
  final bool noExpiry;
  final List<String> skillCodes;
}

class CertificationsData {
  const CertificationsData({required this.items, required this.catalog, required this.max});
  final List<CertificationEntry> items;
  final List<CatalogSkill> catalog;
  final int max;

  factory CertificationsData.fromJson(Map<String, dynamic> j) => CertificationsData(
        max: j['max'] as int,
        catalog: [for (final s in j['catalog'] as List) CatalogSkill(code: (s as Map<String, dynamic>)['code'] as String, name: s['name'] as String, category: s['category'] as String)],
        items: [
          for (final c in j['items'] as List)
            CertificationEntry(
              id: (c as Map<String, dynamic>)['id'] as String,
              name: c['name'] as String,
              issuer: c['issuer'] as String,
              issueDate: c['issueDate'] as String?,
              expiryDate: c['expiryDate'] as String?,
              noExpiry: c['noExpiry'] as bool,
              credentialId: c['credentialId'] as String?,
              url: c['url'] as String?,
              skillCodes: [for (final s in c['skillCodes'] as List) s as String],
            ),
        ],
      );

  String skillName(String code) => catalog.firstWhere((c) => c.code == code, orElse: () => CatalogSkill(code: code, name: code, category: '')).name;
}

/// What the student typed. Empty text is sent as empty; the server turns it into "not set", as the web form does.
class CertificationInput {
  const CertificationInput({required this.name, required this.issuer, required this.issueDate, required this.expiryDate, required this.noExpiry, required this.credentialId, required this.url, required this.skillCodes});
  final String name, issuer, issueDate, expiryDate, credentialId, url;
  final bool noExpiry;
  final List<String> skillCodes;
  Map<String, Object?> toJson() => {'name': name, 'issuer': issuer, 'issueDate': issueDate, 'expiryDate': expiryDate, 'noExpiry': noExpiry, 'credentialId': credentialId, 'url': url, 'skillCodes': skillCodes};
}
