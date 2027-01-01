import 'dart:typed_data';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../billing/billing_models.dart';
import '../community/community_models.dart';
import '../notifications/notifications_models.dart';
import '../passport/passport_models.dart';
import '../renewal/renewal_models.dart';
import '../hackathons/hackathons_models.dart';
import '../hackathons/zing_models.dart';
import '../skills/skills_models.dart';
import '../certificates/certificates_models.dart';
import '../events/events_models.dart';
import '../home/home_models.dart';
import '../profile/profile_models.dart';
import '../registration/registration_models.dart';
import '../skills/about_models.dart';
import '../skills/week_report_models.dart';
import '../skills/target_role_models.dart';
import '../skills/accomplishments_models.dart';
import '../skills/certifications_models.dart';
import '../skills/education_models.dart';
import '../skills/personal_models.dart';
import '../skills/internships_models.dart';
import '../skills/projects_models.dart';
import '../skills/skill_levels_models.dart';
import '../skills/tools_models.dart';
import 'auth_models.dart';

/// The `/api/mobile` routes (DC-265, DC-270). The server address comes from the build, never from code:
/// `flutter run --dart-define=API_BASE=https://...`.
abstract class OneApi {
  /// The server's host name; an https invitation link is only accepted for this host.
  String get host;

  /// Board M02: null when the link is used, old or unknown.
  Future<InvitePreview?> invitePreview(String token);

  /// First screen (DC-349): starred speakers from the library; empty when it cannot be reached.
  Future<List<SignInSpeaker>> signInSpeakers();

  Uri startUrl({required String provider, required String challenge, required String state, String? invite});
  Future<Granted?> exchange({required String code, required String verifier});

  /// DC-372: the server's answer to an Apple token, with the same keys as the browser sign-in link. Null when refused or unreachable.
  Future<Map<String, String>?> apple({required String identityToken, required String challenge, String? invite});
  Future<MeResult> me(String token);
  Future<void> logout(String token);

  /// Board M08. Throws [HomeUnavailable] when the server cannot be reached, [HomeUnauthorized] when the session is no longer valid.
  Future<HomeData> home(String token);

  /// Board M09. Same failures as [home].
  Future<List<EventRow>> events(String token);

  /// Board M10: null when the session is not the student's to see.
  Future<EventDetail?> eventDetail(String token, int id);

  /// One tap on Register (DC-287). True when the server registered the student or already had.
  Future<bool> registerEvent(String token, int id);

  /// Board M11. Same failures as [home].
  Future<CertificatesData> certificates(String token);
  Future<ItemSaveResult> confirmCertificateName(String token, String name);

  /// Board M30 and Save changes (DC-293). Same failures as [home]; saving answers [ProfileSaveResult].
  Future<ProfileData> profile(String token);
  Future<ProfileSaveResult> saveProfile(String token, ProfileEdit edit);

  /// Board M03 (DC-306): what the first-time form needs, and saving it. Same failures as [home].
  Future<RegistrationForm> registrationForm(String token);
  Future<RegistrationResult> register(String token, RegistrationInput input);

  /// Key skills and tools edited on the phone (DC-312). Same failures as [home]; changes answer [ItemSaveResult].
  Future<ToolList> tools(String token);

  /// Headline and summary edited on the phone (DC-320).
  Future<AboutData> about(String token);
  Future<ReportSent> sendReport(String token, {required String assignmentId, required int weekNo, required String note, required String fileName, required Uint8List bytes});
  Future<TargetRoleData> targetRole(String token, String query);
  Future<ItemSaveResult> saveTargetRole(String token, String? roleId);
  Future<ItemSaveResult> saveAbout(String token, AboutInput input);

  /// Personal details edited on the phone (DC-319).
  Future<PersonalData> personal(String token);
  Future<ItemSaveResult> savePersonal(String token, PersonalInput input);

  /// Accomplishments edited on the phone (DC-318).
  Future<AccomplishmentsData> accomplishments(String token);
  Future<ItemSaveResult> saveAccomplishment(String token, {String? id, required AccomplishmentInput input});
  Future<ItemSaveResult> deleteAccomplishment(String token, String id);

  /// Certifications edited on the phone (DC-317).
  Future<CertificationsData> certifications(String token);
  Future<ItemSaveResult> saveCertification(String token, {String? id, required CertificationInput input});
  Future<ItemSaveResult> deleteCertification(String token, String id);

  /// Internships edited on the phone (DC-316).
  Future<InternshipsData> internships(String token);
  Future<ItemSaveResult> saveInternship(String token, {String? id, required InternshipInput input});
  Future<ItemSaveResult> deleteInternship(String token, String id);

  /// Education edited on the phone (DC-315).
  Future<EducationData> education(String token);
  Future<ItemSaveResult> saveEducation(String token, {String? id, required EducationInput input});
  Future<ItemSaveResult> deleteEducation(String token, String id);

  /// Projects edited on the phone (DC-314).
  Future<ProjectsData> projects(String token);
  Future<ItemSaveResult> saveProject(String token, {String? id, required ProjectInput input});
  Future<ItemSaveResult> deleteProject(String token, String id);

  /// Skills with levels edited on the phone (DC-313).
  Future<SkillLevelsData> skillLevels(String token);
  Future<ItemSaveResult> saveSkillLevel(String token, {required String code, required int level});
  Future<ItemSaveResult> saveTool(String token, {String? id, required ToolInput input});
  Future<ItemSaveResult> deleteTool(String token, String id);

  /// Board M29 (DC-295). Null when the student has no Billing (the college pays). Same failures as [home].
  Future<BillingData?> billing(String token);

  /// A five-minute address for the receipt of one paid payment; null when the server refused.
  Future<Uri?> receiptLink(String token, String paymentId);

  /// Boards M26 to M28 (DC-298). Null when the student has no renewal of their own (the college holds the seat). Same failures as [home].
  Future<RenewalData?> renewal(String token);

  /// Sends the student ID card (a JPG) with the degree level; the claim starts under review.
  Future<RenewalActionResult> sendIdCard(String token, {required String degreeLevel, required String fileName, required List<int> bytes});

  /// Unticks the master's box: the claim and its card are deleted (an approved claim stays).
  Future<RenewalActionResult> withdrawIdCard(String token);

  /// Continue to payment for the year of study chosen; the answer carries the payment page address.
  Future<PayStart> startPayment(String token, String yearOfStudy);

  /// The result of one renewal; null when it could not be asked.
  Future<PaymentStatus?> paymentStatus(String token, String id);

  /// Boards M14 to M17 (DC-300). Null when Skills is not open to this account yet. Same failures as [home].
  Future<SkillsData?> skills(String token);
  Future<HackathonsData> hackathons(String token);
  Future<HackDetail?> hackathon(String token, String id);
  Future<TeamData> team(String token, String? hackathonId);
  Future<ConnectData> connect(String token);
  Future<ItemSaveResult> requestAction(String token, String id, String action);
  Future<ItemSaveResult> reportRequest(String token, String id, String reason);
  Future<ItemSaveResult> sendTeamRequest(String token, {required String hackathonId, required String pickToken});
  Future<ItemSaveResult> saveHackathon(String token, {required String hackathonId, required bool on});
  Future<SavedData> savedHacks(String token);
  Future<ItemSaveResult> setFollow(String token, String interestId, bool on);
  Future<ItemSaveResult> setZingAlert(String token, {required String key, required bool on});
  Future<ZingProfileData> zingProfile(String token);
  Future<ItemSaveResult> saveZingProfile(String token, ZingProfileInput input);
  Future<ItemSaveResult> setZingConsent(String token, {bool? useAnswers, bool? showCard});

  /// Board M13 (DC-299). Same failures as [home].
  Future<NotesData> notifications(String token);

  /// Clear all notifications; false when the server did not do it.
  Future<bool> clearNotifications(String token);

  /// Board M12 (DC-297). Same failures as [home].
  Future<CommunityData> community(String token);

  /// Board M25 (DC-296). Same failures as [home].
  Future<PassportData> passport(String token);
  Future<PassportStatusInfo> passportStatus(String token);

  /// A five-minute address for the student's own Passport PDF; null when the server refused (a required section is missing).
  Future<Uri?> passportFileLink(String token);

  /// A five-minute address that downloads one of the student's own certificates (kind is pdf or png); null when the server refused.
  Future<Uri?> certificateLink(String token, String id, String kind);

  /// The PNG itself, for the picture on the certificate card (DC-381); null when it could not be fetched.
  Future<Uint8List?> certificatePreview(String token, String id);

  /// "Remind me by email" (DC-280): sends either the one-purpose code with its verifier, or the saved session token. True when the server accepted it.
  Future<bool> remindMe({String? code, String? verifier, String? token});
}

class HttpOneApi implements OneApi {
  HttpOneApi({required this.base, http.Client? client, this.retryWait = const Duration(milliseconds: 700)}) : _http = client ?? http.Client();
  final Duration retryWait;
  final Uri base;
  final http.Client _http;

  @override
  String get host => base.host;

  @override
  Future<InvitePreview?> invitePreview(String token) async {
    try {
      final r = await _http.get(_u('/api/mobile/invite', {'token': token}));
      if (r.statusCode != 200) return null;
      final j = jsonDecode(r.body) as Map<String, dynamic>;
      return InvitePreview(college: j['college'] as String?, maskedEmail: j['maskedEmail'] as String);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<List<SignInSpeaker>> signInSpeakers() async {
    try {
      final r = await _http.get(_u('/api/mobile/sign-in-speakers')).timeout(const Duration(seconds: 8));
      if (r.statusCode != 200) return const [];
      final list = (jsonDecode(r.body) as Map<String, dynamic>)['speakers'] as List<dynamic>;
      return [
        for (final e in list)
          SignInSpeaker(id: (e as Map<String, dynamic>)['id'] as int, name: e['name'] as String, photo: e['photo'] as String?),
      ];
    } catch (_) {
      return const [];
    }
  }

  /// Builds an address on the server. A path written with a query ("/api/x?q=1") keeps its question mark as the start of the query;
  /// `Uri.replace(path:)` alone would turn it into %3F and ask for a page that does not exist (DC-351).
  Uri _u(String path, [Map<String, String>? q]) {
    final i = path.indexOf('?');
    if (i < 0) return base.replace(path: path, queryParameters: q);
    return base.replace(path: path.substring(0, i), query: path.substring(i + 1));
  }

  @override
  Uri startUrl({required String provider, required String challenge, required String state, String? invite}) =>
      _u('/api/mobile/auth/start', {
        'provider': provider,
        'challenge': challenge,
        'state': state,
        if (invite != null && invite.isNotEmpty) 'invite': invite,
      });

  @override
  Future<Granted?> exchange({required String code, required String verifier}) async {
    final r = await _http.post(
      _u('/api/mobile/auth/token'),
      headers: {'content-type': 'application/json'},
      body: jsonEncode({'code': code, 'verifier': verifier}),
    );
    if (r.statusCode != 200) return null;
    final j = jsonDecode(r.body) as Map<String, dynamic>;
    return Granted(token: j['token'] as String, expiresAt: DateTime.parse(j['expiresAt'] as String));
  }

  @override
  Future<Map<String, String>?> apple({required String identityToken, required String challenge, String? invite}) async {
    try {
      final r = await _http.post(
        _u('/api/mobile/auth/apple'),
        headers: {'content-type': 'application/json'},
        body: jsonEncode({'identityToken': identityToken, 'challenge': challenge, 'invite': ?invite}),
      );
      if (r.statusCode != 200) return null;
      final j = jsonDecode(r.body) as Map<String, dynamic>;
      // The browser link calls the last-used time "last"; this answer calls it "lastActive".
      return {for (final e in j.entries) if (e.value is String) (e.key == 'lastActive' ? 'last' : e.key): e.value as String};
    } on Exception {
      return null;
    }
  }

  @override
  Future<MeResult> me(String token) async {
    final http.Response r;
    try {
      r = await _http.get(_u('/api/mobile/me'), headers: {'authorization': 'Bearer $token'});
    } on Exception {
      return const MeResult.failed(MeFailure.offline);
    }
    if (r.statusCode == 200) return MeResult.ok(Me.fromJson(jsonDecode(r.body) as Map<String, dynamic>));
    if (r.statusCode >= 500) return const MeResult.failed(MeFailure.offline);
    Map<String, dynamic> j = {};
    try {
      j = jsonDecode(r.body) as Map<String, dynamic>;
    } on FormatException {
      // fall through to invalid
    }
    final chapter = j['chapter'] as String?;
    final at = j['at'] as String?;
    return switch (j['reason']) {
      'replaced' => MeResult.failed(MeFailure.replaced, at: at),
      'chapter_not_started' => MeResult.failed(MeFailure.chapterNotStarted, chapter: chapter, at: at),
      'chapter_expired' => MeResult.failed(MeFailure.chapterExpired, chapter: chapter, at: at),
      'membership_expired' => const MeResult.failed(MeFailure.chapterExpired), // DC-371: the same card as an ended chapter
      'chapter_suspended' => MeResult.failed(MeFailure.chapterSuspended, chapter: chapter, at: at),
      _ => const MeResult.failed(MeFailure.invalid),
    };
  }

  @override
  Future<void> logout(String token) async {
    try {
      await _http.post(_u('/api/mobile/auth/logout'), headers: {'authorization': 'Bearer $token'});
    } on Exception {
      // The phone forgets the token either way; the server session ends by itself after 30 days.
    }
  }

  @override
  Future<bool> remindMe({String? code, String? verifier, String? token}) async {
    try {
      final r = await _http.post(
        _u('/api/mobile/chapter-reminder'),
        headers: {'content-type': 'application/json', if (token != null) 'authorization': 'Bearer $token'},
        body: jsonEncode({'code': ?code, 'verifier': ?verifier}),
      );
      return r.statusCode == 200;
    } catch (_) {
      return false;
    }
  }

  @override
  Future<HomeData> home(String token) async {
    final http.Response r;
    try {
      r = await _http.get(_u('/api/mobile/home'), headers: {'authorization': 'Bearer $token'});
    } on Exception {
      throw const HomeUnavailable();
    }
    if (r.statusCode == 401) throw const HomeUnauthorized();
    if (r.statusCode != 200) throw const HomeUnavailable();
    try {
      return HomeData.fromJson(jsonDecode(r.body) as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<List<EventRow>> events(String token) async {
    final body = await _getJson('/api/mobile/events', token);
    try {
      return [for (final e in (body as Map<String, dynamic>)['events'] as List<dynamic>) EventRow.fromJson(e as Map<String, dynamic>)];
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<EventDetail?> eventDetail(String token, int id) async {
    final body = await _getJson('/api/mobile/events/$id', token, notFoundIsNull: true);
    if (body == null) return null;
    try {
      return EventDetail.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<bool> registerEvent(String token, int id) async {
    try {
      final r = await _http.post(_u('/api/mobile/events/$id/rsvp'), headers: {'authorization': 'Bearer $token'});
      return r.statusCode == 200;
    } on Exception {
      return false;
    }
  }

  @override
  Future<ItemSaveResult> confirmCertificateName(String token, String name) async {
    try {
      final r = await _http.put(_u('/api/mobile/certificates/name'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode({'name': name}));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<CertificatesData> certificates(String token) async {
    final body = await _getJson('/api/mobile/certificates', token);
    try {
      return CertificatesData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<Uri?> certificateLink(String token, String id, String kind) async {
    try {
      final r = await _http.post(_u('/api/mobile/certificates/$id/link', {'kind': kind}), headers: {'authorization': 'Bearer $token'});
      if (r.statusCode != 200) return null;
      return Uri.parse((jsonDecode(r.body) as Map<String, dynamic>)['url'] as String);
    } on Object {
      return null;
    }
  }

  @override
  Future<Uint8List?> certificatePreview(String token, String id) async {
    final url = await certificateLink(token, id, 'png');
    if (url == null) return null;
    try {
      final r = await _http.get(url);
      return r.statusCode == 200 ? r.bodyBytes : null;
    } on Object {
      return null;
    }
  }

  @override
  Future<ProfileData> profile(String token) async {
    final body = await _getJson('/api/mobile/profile', token);
    try {
      return ProfileData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<ProfileSaveResult> saveProfile(String token, ProfileEdit edit) async {
    try {
      final r = await _http.put(_u('/api/mobile/profile'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode(edit.toJson()));
      if (r.statusCode == 200) return const ProfileSaveResult(ok: true);
      if (r.statusCode == 400) {
        final f = (jsonDecode(r.body) as Map<String, dynamic>)['fields'];
        return ProfileSaveResult(ok: false, fields: {if (f is Map<String, dynamic>) for (final e in f.entries) e.key: '${e.value}'});
      }
      return const ProfileSaveResult(ok: false, unreachable: true);
    } on Object {
      return const ProfileSaveResult(ok: false, unreachable: true);
    }
  }

  @override
  Future<ReportSent> sendReport(String token, {required String assignmentId, required int weekNo, required String note, required String fileName, required Uint8List bytes}) async {
    try {
      final req = http.MultipartRequest('POST', _u('/api/mobile/internships/$assignmentId/reports'))
        ..headers['authorization'] = 'Bearer $token'
        ..fields['weekNo'] = '$weekNo'
        ..fields['note'] = note
        ..files.add(http.MultipartFile.fromBytes('file', bytes, filename: fileName));
      final r = await http.Response.fromStream(await _http.send(req));
      final result = _itemResult(r.statusCode, r.body);
      var late = false;
      if (result.ok) {
        try {
          late = (jsonDecode(r.body) as Map<String, dynamic>)['late'] == true;
        } on Object {
          late = false;
        }
      }
      return ReportSent(result, late: late);
    } on Object {
      return const ReportSent(ItemSaveResult(ok: false, failure: ItemFailure.unreachable));
    }
  }

  @override
  Future<TargetRoleData> targetRole(String token, String query) async {
    final body = await _getJson('/api/mobile/target-role?q=${Uri.encodeQueryComponent(query)}', token);
    try {
      return TargetRoleData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<ItemSaveResult> saveTargetRole(String token, String? roleId) async {
    try {
      final r = await _http.put(_u('/api/mobile/target-role'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode({'roleId': roleId}));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<AboutData> about(String token) async {
    final body = await _getJson('/api/mobile/about', token);
    try {
      return AboutData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<ItemSaveResult> saveAbout(String token, AboutInput input) async {
    try {
      final r = await _http.put(_u('/api/mobile/about'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode(input.toJson()));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<PersonalData> personal(String token) async {
    final body = await _getJson('/api/mobile/personal', token);
    try {
      return PersonalData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<ItemSaveResult> savePersonal(String token, PersonalInput input) async {
    try {
      final r = await _http.put(_u('/api/mobile/personal'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode(input.toJson()));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<AccomplishmentsData> accomplishments(String token) async {
    final body = await _getJson('/api/mobile/profile-lists/accomplishments', token);
    try {
      return AccomplishmentsData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<ItemSaveResult> saveAccomplishment(String token, {String? id, required AccomplishmentInput input}) async {
    try {
      final headers = {'authorization': 'Bearer $token', 'content-type': 'application/json'};
      final r = id == null
          ? await _http.post(_u('/api/mobile/profile-lists/accomplishments'), headers: headers, body: jsonEncode(input.toJson()))
          : await _http.put(_u('/api/mobile/profile-lists/accomplishments/$id'), headers: headers, body: jsonEncode(input.toJson()));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<ItemSaveResult> deleteAccomplishment(String token, String id) async {
    try {
      final r = await _http.delete(_u('/api/mobile/profile-lists/accomplishments/$id'), headers: {'authorization': 'Bearer $token'});
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<CertificationsData> certifications(String token) async {
    final body = await _getJson('/api/mobile/profile-lists/certifications', token);
    try {
      return CertificationsData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<ItemSaveResult> saveCertification(String token, {String? id, required CertificationInput input}) async {
    try {
      final headers = {'authorization': 'Bearer $token', 'content-type': 'application/json'};
      final r = id == null
          ? await _http.post(_u('/api/mobile/profile-lists/certifications'), headers: headers, body: jsonEncode(input.toJson()))
          : await _http.put(_u('/api/mobile/profile-lists/certifications/$id'), headers: headers, body: jsonEncode(input.toJson()));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<ItemSaveResult> deleteCertification(String token, String id) async {
    try {
      final r = await _http.delete(_u('/api/mobile/profile-lists/certifications/$id'), headers: {'authorization': 'Bearer $token'});
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<InternshipsData> internships(String token) async {
    final body = await _getJson('/api/mobile/profile-lists/internships', token);
    try {
      return InternshipsData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<ItemSaveResult> saveInternship(String token, {String? id, required InternshipInput input}) async {
    try {
      final headers = {'authorization': 'Bearer $token', 'content-type': 'application/json'};
      final r = id == null
          ? await _http.post(_u('/api/mobile/profile-lists/internships'), headers: headers, body: jsonEncode(input.toJson()))
          : await _http.put(_u('/api/mobile/profile-lists/internships/$id'), headers: headers, body: jsonEncode(input.toJson()));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<ItemSaveResult> deleteInternship(String token, String id) async {
    try {
      final r = await _http.delete(_u('/api/mobile/profile-lists/internships/$id'), headers: {'authorization': 'Bearer $token'});
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<EducationData> education(String token) async {
    final body = await _getJson('/api/mobile/profile-lists/education', token);
    try {
      return EducationData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<ItemSaveResult> saveEducation(String token, {String? id, required EducationInput input}) async {
    try {
      final headers = {'authorization': 'Bearer $token', 'content-type': 'application/json'};
      final r = id == null
          ? await _http.post(_u('/api/mobile/profile-lists/education'), headers: headers, body: jsonEncode(input.toJson()))
          : await _http.put(_u('/api/mobile/profile-lists/education/$id'), headers: headers, body: jsonEncode(input.toJson()));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<ItemSaveResult> deleteEducation(String token, String id) async {
    try {
      final r = await _http.delete(_u('/api/mobile/profile-lists/education/$id'), headers: {'authorization': 'Bearer $token'});
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<ProjectsData> projects(String token) async {
    final body = await _getJson('/api/mobile/projects', token);
    try {
      return ProjectsData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<ItemSaveResult> saveProject(String token, {String? id, required ProjectInput input}) async {
    try {
      final headers = {'authorization': 'Bearer $token', 'content-type': 'application/json'};
      final r = id == null
          ? await _http.post(_u('/api/mobile/projects'), headers: headers, body: jsonEncode(input.toJson()))
          : await _http.put(_u('/api/mobile/projects/$id'), headers: headers, body: jsonEncode(input.toJson()));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<ItemSaveResult> deleteProject(String token, String id) async {
    try {
      final r = await _http.delete(_u('/api/mobile/projects/$id'), headers: {'authorization': 'Bearer $token'});
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<SkillLevelsData> skillLevels(String token) async {
    final body = await _getJson('/api/mobile/skill-levels', token);
    try {
      return SkillLevelsData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<ItemSaveResult> saveSkillLevel(String token, {required String code, required int level}) async {
    try {
      final r = await _http.put(_u('/api/mobile/skill-levels'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode({'ratings': [{'code': code, 'level': level}]}));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<ToolList> tools(String token) async {
    final body = await _getJson('/api/mobile/profile-lists/tools', token);
    try {
      return ToolList.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  ItemSaveResult _itemResult(int status, String body) {
    if (status == 200 || status == 201) return const ItemSaveResult(ok: true);
    if (status == 401) return const ItemSaveResult(ok: false, failure: ItemFailure.session);
    if (status >= 500) return const ItemSaveResult(ok: false, failure: ItemFailure.server);
    try {
      final j = jsonDecode(body) as Map<String, dynamic>;
      final f = j['fields'];
      final fields = {if (f is Map<String, dynamic>) for (final e in f.entries) e.key: '${e.value}'};
      return ItemSaveResult(ok: false, fields: fields, message: j['error'] as String?, failure: fields.isNotEmpty ? ItemFailure.fields : ItemFailure.refused);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.server);
    }
  }

  @override
  Future<ItemSaveResult> saveTool(String token, {String? id, required ToolInput input}) async {
    try {
      final headers = {'authorization': 'Bearer $token', 'content-type': 'application/json'};
      final r = id == null
          ? await _http.post(_u('/api/mobile/profile-lists/tools'), headers: headers, body: jsonEncode(input.toJson()))
          : await _http.put(_u('/api/mobile/profile-lists/tools/$id'), headers: headers, body: jsonEncode(input.toJson()));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<ItemSaveResult> deleteTool(String token, String id) async {
    try {
      final r = await _http.delete(_u('/api/mobile/profile-lists/tools/$id'), headers: {'authorization': 'Bearer $token'});
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<RegistrationForm> registrationForm(String token) async {
    final body = await _getJson('/api/mobile/registration', token);
    try {
      return RegistrationForm.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<RegistrationResult> register(String token, RegistrationInput input) async {
    try {
      final r = await _http.post(_u('/api/mobile/registration'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode(input.toJson()));
      if (r.statusCode == 200) return const RegistrationResult(ok: true);
      if (r.statusCode == 422) {
        final e = (jsonDecode(r.body) as Map<String, dynamic>)['errors'];
        return RegistrationResult(ok: false, errors: {if (e is Map<String, dynamic>) for (final x in e.entries) x.key: '${x.value}'});
      }
      return const RegistrationResult(ok: false, unreachable: true);
    } on Object {
      return const RegistrationResult(ok: false, unreachable: true);
    }
  }

  @override
  Future<BillingData?> billing(String token) async {
    final body = await _getJson('/api/mobile/billing', token, notFoundIsNull: true);
    if (body == null) return null;
    try {
      return BillingData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<Uri?> receiptLink(String token, String paymentId) async {
    try {
      final r = await _http.post(_u('/api/mobile/billing/$paymentId/receipt-link'), headers: {'authorization': 'Bearer $token'});
      if (r.statusCode != 200) return null;
      return Uri.parse((jsonDecode(r.body) as Map<String, dynamic>)['url'] as String);
    } on Object {
      return null;
    }
  }

  @override
  Future<RenewalData?> renewal(String token) async {
    final body = await _getJson('/api/mobile/renewal', token, notFoundIsNull: true);
    if (body == null) return null;
    try {
      return RenewalData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  Future<RenewalActionResult> _renewalAction(Future<http.Response> Function() send) async {
    try {
      final r = await send();
      if (r.statusCode == 200) return const RenewalActionResult(ok: true);
      final msg = (jsonDecode(r.body) as Map<String, dynamic>)['error'];
      return RenewalActionResult(ok: false, message: msg is String ? msg : 'Something went wrong. Please try again.');
    } on Object {
      return const RenewalActionResult(ok: false, message: 'We could not reach DOS Club One. Check your internet and try again.');
    }
  }

  @override
  Future<RenewalActionResult> sendIdCard(String token, {required String degreeLevel, required String fileName, required List<int> bytes}) => _renewalAction(
        () => _http.post(
          _u('/api/mobile/renewal/id-card', {'degreeLevel': degreeLevel, 'fileName': fileName}),
          headers: {'authorization': 'Bearer $token', 'content-type': 'image/jpeg'},
          body: bytes,
        ),
      );

  @override
  Future<RenewalActionResult> withdrawIdCard(String token) => _renewalAction(() => _http.delete(_u('/api/mobile/renewal/claim'), headers: {'authorization': 'Bearer $token'}));

  @override
  Future<PayStart> startPayment(String token, String yearOfStudy) async {
    try {
      final r = await _http.post(_u('/api/mobile/renewal/pay'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode({'yearOfStudy': yearOfStudy}));
      final j = jsonDecode(r.body) as Map<String, dynamic>;
      if (r.statusCode != 200) return PayStart(message: j['error'] as String?);
      return PayStart(id: j['id'] as String, url: Uri.parse(j['url'] as String));
    } on Object {
      return const PayStart();
    }
  }

  @override
  Future<PaymentStatus?> paymentStatus(String token, String id) async {
    try {
      final r = await _http.get(_u('/api/mobile/renewal/status', {'id': id}), headers: {'authorization': 'Bearer $token'});
      if (r.statusCode != 200) return null;
      return PaymentStatus.fromJson(jsonDecode(r.body) as Map<String, dynamic>);
    } on Object {
      return null;
    }
  }

  @override
  Future<HackathonsData> hackathons(String token) async {
    final body = await _getJson('/api/mobile/hackathons', token);
    try {
      return HackathonsData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<HackDetail?> hackathon(String token, String id) async {
    final body = await _getJson('/api/mobile/hackathons/$id', token, notFoundIsNull: true);
    if (body == null) return null;
    try {
      return HackDetail.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  Future<T> _read<T>(String path, String token, T Function(Map<String, dynamic>) parse) async {
    final body = await _getJson(path, token);
    try {
      return parse(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<TeamData> team(String token, String? hackathonId) => _read(hackathonId == null ? '/api/mobile/hackathons/team' : '/api/mobile/hackathons/team?h=${Uri.encodeQueryComponent(hackathonId)}', token, TeamData.fromJson);

  @override
  Future<ItemSaveResult> requestAction(String token, String id, String action) async {
    try {
      final r = await _http.post(_u('/api/mobile/hackathons/requests/$id'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode({'action': action}));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<ItemSaveResult> sendTeamRequest(String token, {required String hackathonId, required String pickToken}) async {
    try {
      final r = await _http.post(_u('/api/mobile/hackathons/requests'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode({'hackathonId': hackathonId, 'token': pickToken}));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<ItemSaveResult> reportRequest(String token, String id, String reason) async {
    try {
      final r = await _http.post(_u('/api/mobile/hackathons/requests/$id/report'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode({'reason': reason}));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<ItemSaveResult> saveHackathon(String token, {required String hackathonId, required bool on}) async {
    try {
      final r = await _http.put(_u('/api/mobile/hackathons/saves'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode({'hackathonId': hackathonId, 'on': on}));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<ConnectData> connect(String token) => _read('/api/mobile/hackathons/connect', token, ConnectData.fromJson);

  @override
  Future<ItemSaveResult> setFollow(String token, String interestId, bool on) async {
    try {
      final r = await _http.put(_u('/api/mobile/hackathons/interests'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode({'interestId': interestId, 'on': on}));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<ItemSaveResult> setZingAlert(String token, {required String key, required bool on}) async {
    try {
      final r = await _http.put(_u('/api/mobile/hackathons/alerts'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode({'key': key, 'on': on}));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<SavedData> savedHacks(String token) => _read('/api/mobile/hackathons/saved', token, SavedData.fromJson);

  @override
  Future<ItemSaveResult> setZingConsent(String token, {bool? useAnswers, bool? showCard}) async {
    try {
      final r = await _http.put(_u('/api/mobile/hackathons/profile/consent'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode({'useAnswers': ?useAnswers, 'showCard': ?showCard}));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<ZingProfileData> zingProfile(String token) => _read('/api/mobile/hackathons/profile', token, ZingProfileData.fromJson);

  @override
  Future<ItemSaveResult> saveZingProfile(String token, ZingProfileInput input) async {
    try {
      final r = await _http.put(_u('/api/mobile/hackathons/profile'), headers: {'authorization': 'Bearer $token', 'content-type': 'application/json'}, body: jsonEncode(input.toJson()));
      return _itemResult(r.statusCode, r.body);
    } on Object {
      return const ItemSaveResult(ok: false, failure: ItemFailure.unreachable);
    }
  }

  @override
  Future<SkillsData?> skills(String token) async {
    final body = await _getJson('/api/mobile/skills', token, notFoundIsNull: true);
    if (body == null) return null;
    try {
      return SkillsData.fromJson(body as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<NotesData> notifications(String token) async {
    final body = await _getJson('/api/mobile/notifications', token);
    try {
      return NotesData.fromJson(body! as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<bool> clearNotifications(String token) async {
    try {
      final r = await _http.post(_u('/api/mobile/notifications/clear'), headers: {'authorization': 'Bearer $token'});
      return r.statusCode == 200;
    } on Object {
      return false;
    }
  }

  @override
  Future<CommunityData> community(String token) async {
    final body = await _getJson('/api/mobile/community', token);
    try {
      return CommunityData.fromJson(body! as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<PassportData> passport(String token) async {
    final body = await _getJson('/api/mobile/passport', token);
    try {
      return PassportData.fromJson(body! as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<PassportStatusInfo> passportStatus(String token) async {
    final body = await _getJson('/api/mobile/passport/status', token);
    try {
      return PassportStatusInfo.fromJson(body! as Map<String, dynamic>);
    } on Object {
      throw const HomeUnavailable();
    }
  }

  @override
  Future<Uri?> passportFileLink(String token) async {
    try {
      final r = await _http.post(_u('/api/mobile/passport/file-link'), headers: {'authorization': 'Bearer $token'});
      if (r.statusCode != 200) return null;
      return Uri.parse((jsonDecode(r.body) as Map<String, dynamic>)['url'] as String);
    } on Object {
      return null;
    }
  }

  Future<Object?> _getJson(String path, String token, {bool notFoundIsNull = false}) async {
    // A read can be asked again safely: one more try after a short wait when the server or the network hiccuped (DC-350).
    http.Response? got;
    for (var attempt = 0; attempt < 2 && got == null; attempt++) {
      try {
        final x = await _http.get(_u(path), headers: {'authorization': 'Bearer $token'});
        if (x.statusCode >= 500 && attempt == 0) {
          await Future<void>.delayed(retryWait);
          continue;
        }
        got = x;
      } on Exception {
        if (attempt == 1) throw const HomeUnavailable();
        await Future<void>.delayed(retryWait);
      }
    }
    final r = got ?? (throw const HomeUnavailable());
    if (r.statusCode == 401) throw const HomeUnauthorized();
    if (notFoundIsNull && r.statusCode == 404) return null;
    if (r.statusCode != 200) throw const HomeUnavailable();
    try {
      return jsonDecode(r.body);
    } on Object {
      throw const HomeUnavailable();
    }
  }
}

class HomeUnavailable implements Exception {
  const HomeUnavailable();
}

class HomeUnauthorized implements Exception {
  const HomeUnauthorized();
}
