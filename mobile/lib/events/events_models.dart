/// What `/api/mobile/events` returns for board M09: one row per session the student can see.
class EventRow {
  const EventRow({required this.id, required this.episode, required this.title, required this.date, required this.upcoming, required this.registered, required this.canRegister, required this.status, required this.minutes, required this.certificate});
  final int id;
  final int? episode;
  final String? title;
  final String date; // 2026-11-27
  final bool upcoming;
  final bool registered;
  final bool canRegister;
  final String status; // registered | present | partial | absent | not_synced | pending
  final double minutes;
  final String certificate; // download | dash | eligible | needs_40 | waiting | none_under_40

  factory EventRow.fromJson(Map<String, dynamic> j) => EventRow(
        id: j['id'] as int,
        episode: j['episode'] as int?,
        title: j['title'] as String?,
        date: j['date'] as String,
        upcoming: j['upcoming'] as bool,
        registered: j['registered'] as bool,
        canRegister: j['canRegister'] as bool,
        status: j['status'] as String,
        minutes: (j['minutes'] as num).toDouble(),
        certificate: j['certificate'] as String,
      );
}

class EventAttendance {
  const EventAttendance({required this.status, required this.minutes, required this.certificate});
  final String status;
  final double minutes;
  final String certificate;
}

class EventMaterial {
  const EventMaterial({required this.title, required this.url});
  final String title;
  final String url;
}

class EventLounge {
  const EventLounge({required this.notes, required this.recordingUrl, required this.materials});
  final String? notes;
  final String? recordingUrl;
  final List<EventMaterial> materials;
}

/// `/api/mobile/events/<id>` for board M10.
class EventDetail {
  const EventDetail({required this.id, required this.episode, required this.title, required this.date, required this.time, required this.mode, required this.recap, required this.upcoming, required this.registered, required this.canRegister, required this.attendance, required this.lounge, required this.speakerName, required this.speakerDesignation});
  final int id;
  final int? episode;
  final String? title;
  final String date;
  final String? time; // "7:00 PM - 8:00 PM" as the team entered it
  final String? mode;
  final String? recap;
  final bool upcoming;
  final bool registered;
  final bool canRegister;
  final EventAttendance? attendance;
  final EventLounge? lounge;
  final String? speakerName;
  final String? speakerDesignation;

  factory EventDetail.fromJson(Map<String, dynamic> j) {
    final a = j['attendance'] as Map<String, dynamic>?;
    final l = j['lounge'] as Map<String, dynamic>?;
    final s = j['speaker'] as Map<String, dynamic>;
    return EventDetail(
      id: j['id'] as int,
      episode: j['episode'] as int?,
      title: j['title'] as String?,
      date: j['date'] as String,
      time: j['time'] as String?,
      mode: j['mode'] as String?,
      recap: j['recap'] as String?,
      upcoming: j['upcoming'] as bool,
      registered: j['registered'] as bool,
      canRegister: j['canRegister'] as bool,
      attendance: a == null ? null : EventAttendance(status: a['status'] as String, minutes: (a['minutes'] as num).toDouble(), certificate: a['certificate'] as String),
      lounge: l == null
          ? null
          : EventLounge(
              notes: l['notes'] as String?,
              recordingUrl: l['recordingUrl'] as String?,
              materials: [for (final m in l['materials'] as List<dynamic>) EventMaterial(title: (m as Map<String, dynamic>)['title'] as String, url: m['url'] as String)],
            ),
      speakerName: s['name'] as String?,
      speakerDesignation: s['designation'] as String?,
    );
  }
}
