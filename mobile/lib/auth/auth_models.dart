/// Status words the server puts in the link back to the app (DC-270).
enum SignInStatus {
  ok,
  firstTime,
  otherDevice,
  notEnrolled,
  inviteMismatch,
  deactivated,
  conflict,
  chapterNotStarted,
  chapterExpired,
  chapterSuspended,
  error;

  static SignInStatus parse(String? word) => switch (word) {
        'ok' => ok,
        'first_time' => firstTime,
        'other_device' => otherDevice,
        'not_enrolled' => notEnrolled,
        'invite_mismatch' => inviteMismatch,
        'deactivated' => deactivated,
        'conflict' => conflict,
        'chapter_not_started' => chapterNotStarted,
        'chapter_expired' => chapterExpired,
        'chapter_suspended' => chapterSuspended,
        _ => error,
      };
}

class Me {
  const Me({required this.id, required this.name, required this.email});
  final String id;
  final String name;
  final String email;

  factory Me.fromJson(Map<String, dynamic> j) =>
      Me(id: j['id'] as String, name: j['name'] as String, email: j['email'] as String);
}

/// Why the server refused a token on `GET /api/mobile/me` (DC-270).
enum MeFailure { replaced, chapterNotStarted, chapterExpired, chapterSuspended, invalid, offline }

class MeResult {
  const MeResult.ok(this.me)
      : failure = null,
        chapter = null,
        at = null;
  const MeResult.failed(MeFailure this.failure, {this.chapter, this.at}) : me = null;
  final Me? me;
  final MeFailure? failure;
  final String? chapter;
  final String? at;
}

class Granted {
  const Granted({required this.token, required this.expiresAt});
  final String token;
  final DateTime expiresAt;
}

/// A round speaker picture on the first screen (DC-349): id, name and picture address only.
class SignInSpeaker {
  const SignInSpeaker({required this.id, required this.name, this.photo});
  final int id;
  final String name;
  final String? photo;
}

/// What board M02 shows for an invitation link: the college and the masked email (never the full address).
class InvitePreview {
  const InvitePreview({required this.college, required this.maskedEmail});
  final String? college;
  final String maskedEmail;
}
