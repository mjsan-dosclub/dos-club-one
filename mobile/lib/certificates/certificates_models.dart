/// `/api/mobile/certificates` for board M11.
class LinkedInRow {
  const LinkedInRow({required this.label, required this.value});
  final String label, value;
}

class CertificateItem {
  const CertificateItem({required this.id, required this.title, required this.sessionDate, required this.issuedAt, required this.revoked, required this.linkedin});
  final String id; // OSF-XXXX-XXXX-XXXX
  final String title;
  final String sessionDate; // 2026-11-27
  final String issuedAt; // ISO instant
  final bool revoked;
  final List<LinkedInRow> linkedin;
}

class PendingCertificate {
  const PendingCertificate({required this.episode, required this.title, required this.date});
  final int? episode;
  final String? title;
  final String date;
}

class CertificatesData {
  const CertificatesData({required this.nameConfirmed, required this.confirmNameUrl, required this.linkedinHelpUrl, required this.certificates, required this.pending, this.suggestedName = ''});
  final bool nameConfirmed;
  final String suggestedName; // the member's name, offered when confirming
  final String confirmNameUrl;
  final String linkedinHelpUrl;
  final List<CertificateItem> certificates;
  final List<PendingCertificate> pending;

  factory CertificatesData.fromJson(Map<String, dynamic> j) => CertificatesData(
        nameConfirmed: j['nameConfirmed'] as bool,
        confirmNameUrl: j['confirmNameUrl'] as String,
        suggestedName: (j['suggestedName'] as String?) ?? '',
        linkedinHelpUrl: j['linkedinHelpUrl'] as String,
        certificates: [
          for (final c in j['certificates'] as List<dynamic>)
            CertificateItem(
              id: (c as Map<String, dynamic>)['id'] as String,
              title: c['title'] as String,
              sessionDate: c['sessionDate'] as String,
              issuedAt: c['issuedAt'] as String,
              revoked: c['status'] == 'REVOKED',
              linkedin: [for (final r in c['linkedin'] as List<dynamic>) LinkedInRow(label: (r as Map<String, dynamic>)['label'] as String, value: r['value'] as String)],
            ),
        ],
        pending: [for (final p in j['pending'] as List<dynamic>) PendingCertificate(episode: (p as Map<String, dynamic>)['episode'] as int?, title: p['title'] as String?, date: p['date'] as String)],
      );
}
