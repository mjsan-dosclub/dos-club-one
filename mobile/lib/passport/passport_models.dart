/// `/api/mobile/passport` for board M25 (DC-296). A passport that is not active carries only [status] and [renewUrl].
class PassportSession {
  const PassportSession({required this.id, required this.title, required this.date, required this.certificateId});
  final String id, title, date; // date is a calendar day (2026-11-27)
  final String? certificateId;
  factory PassportSession.fromJson(Map<String, dynamic> j) => PassportSession(id: '${j['id']}', title: j['title'] as String, date: j['date'] as String, certificateId: j['certificateId'] as String?);
}

class PassportSkill {
  const PassportSkill({required this.name, required this.label, required this.source});
  final String name, label, source; // label: Verified by DOS Club | Self-reported | Workshop exposure
  factory PassportSkill.fromJson(Map<String, dynamic> j) => PassportSkill(name: j['name'] as String, label: j['label'] as String, source: j['source'] as String);
}

class PassportCertificate {
  const PassportCertificate({required this.certificateId, required this.session, required this.speaker});
  final String certificateId, session, speaker;
  factory PassportCertificate.fromJson(Map<String, dynamic> j) => PassportCertificate(certificateId: j['certificateId'] as String, session: j['session'] as String, speaker: (j['speaker'] as String?) ?? '');
}

class PassportHackathon {
  const PassportHackathon({required this.title, required this.role, required this.date});
  final String title, role;
  final String? date;
  factory PassportHackathon.fromJson(Map<String, dynamic> j) => PassportHackathon(title: j['title'] as String, role: (j['role'] as String?) ?? '', date: j['date'] as String?);
}

class PassportData {
  const PassportData({
    required this.status,
    required this.renewUrl,
    this.passportId = '',
    this.statusUrl = '',
    this.name = '',
    this.line = '',
    this.memberSince,
    this.sessions = const [],
    this.certificates = 0,
    this.skills = const [],
    this.certs = const [],
    this.hackathons = const [],
    this.missing = const [],
    this.canDownload = false,
  });
  final String status; // active | expired | deactivated
  final String renewUrl;
  final String passportId, statusUrl, name, line;
  final String? memberSince;
  final List<PassportSession> sessions;
  final int certificates; // the counter
  final List<PassportSkill> skills;
  final List<PassportCertificate> certs;
  final List<PassportHackathon> hackathons;
  final List<String> missing; // the required sections still to do
  final bool canDownload;

  bool get active => status == 'active';

  factory PassportData.fromJson(Map<String, dynamic> j) {
    final status = j['status'] as String;
    if (status != 'active') return PassportData(status: status, renewUrl: j['renewUrl'] as String);
    final h = j['header'] as Map<String, dynamic>;
    List<T> list<T>(String k, T Function(Map<String, dynamic>) f) => [for (final e in (j[k] as List)) f(e as Map<String, dynamic>)];
    final education = [h['degree'], h['department']].whereType<String>().where((s) => s.isNotEmpty).join(' ');
    return PassportData(
      status: status,
      renewUrl: j['renewUrl'] as String,
      passportId: j['passportId'] as String,
      statusUrl: j['statusUrl'] as String,
      name: h['name'] as String,
      line: [h['college'], education, h['year']].whereType<String>().where((s) => s.isNotEmpty).join(' · '),
      memberSince: h['memberSince'] as String?,
      sessions: list('sessions', PassportSession.fromJson),
      certificates: ((j['counters'] as Map<String, dynamic>)['certificates'] as num).toInt(),
      skills: list('skills', PassportSkill.fromJson),
      certs: list('certificates', PassportCertificate.fromJson),
      hackathons: list('hackathons', PassportHackathon.fromJson),
      missing: [for (final m in (j['missing'] as List)) m as String],
      canDownload: j['canDownload'] as bool,
    );
  }
}

/// `/api/mobile/passport/status`: what anyone who scans the QR code on the PDF sees (the web's Passport check, board 88). No name, no personal data.
class PassportStatusInfo {
  const PassportStatusInfo({required this.status, required this.passportId, required this.issuedAt});
  final String status; // active | deactivated | expired
  final String passportId, issuedAt; // issuedAt is an ISO instant
  factory PassportStatusInfo.fromJson(Map<String, dynamic> j) => PassportStatusInfo(status: j['status'] as String, passportId: j['passportId'] as String, issuedAt: j['issuedAt'] as String);
}
