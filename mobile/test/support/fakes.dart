import 'dart:typed_data';
import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:one/app.dart' show splashDurationProvider;
import 'package:one/core/intro_seen.dart';
import 'package:one/lock/device_auth.dart';
import 'package:one/lock/lock_controller.dart';
import 'package:one/lock/lock_prefs.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/auth_models.dart';
import 'package:one/auth/browser_sign_in.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/billing/billing_models.dart';
import 'package:one/community/community_models.dart';
import 'package:one/notifications/notifications_models.dart';
import 'package:one/passport/passport_models.dart';
import 'package:one/renewal/id_card_picker.dart';
import 'package:one/renewal/renewal_models.dart';
import 'package:one/hackathons/hackathons_models.dart';
import 'package:one/hackathons/zing_models.dart';
import 'package:one/skills/skills_models.dart';
import 'package:one/certificates/certificates_models.dart';
import 'package:one/events/events_models.dart';
import 'package:one/home/home_models.dart';
import 'package:one/profile/profile_models.dart';
import 'package:one/registration/registration_models.dart';
import 'package:one/skills/about_models.dart';
import 'package:one/skills/week_report_models.dart';
import 'package:one/skills/target_role_models.dart';
import 'package:one/skills/accomplishments_models.dart';
import 'package:one/skills/certifications_models.dart';
import 'package:one/skills/education_models.dart';
import 'package:one/skills/personal_models.dart';
import 'package:one/skills/internships_models.dart';
import 'package:one/skills/projects_models.dart';
import 'package:one/skills/skill_levels_models.dart';
import 'package:one/skills/tools_models.dart';
import 'package:one/auth/session_store.dart';

class MemoryStore implements SessionStore {
  String? token;
  @override
  Future<String?> read() async => token;
  @override
  Future<void> write(String t) async => token = t;
  @override
  Future<void> clear() async => token = null;
}

class FakeApi implements OneApi {
  /// What Home shows; set [homeError] to make the call fail.
  HomeData homeData = HomeData(
    name: 'Meena Test',
    chapter: const HomeChapter(name: 'Sample College of Engineering', validUntil: '2027-11-14', week: 18, graceDaysLeft: null),
    next: const NextSession(id: 21, episode: 21, title: 'Your First Open Source Contribution', startsAt: '2026-12-04T13:30:00.000Z', mode: 'Online', registered: true, canRegister: false, join: JoinState.before, joinOpensAt: '2026-12-04T13:15:00.000Z', joinUrl: null),
    certificatesReady: 2,
    recent: const [RecentSession(id: 20, episode: 20, date: '2026-11-27', status: 'present'), RecentSession(id: 19, episode: 19, date: '2026-11-20', status: 'partial'), RecentSession(id: 18, episode: 18, date: '2026-11-13', status: 'pending')],
  );
  Object? homeError;
  int homeCalls = 0;
  @override
  Future<HomeData> home(String token) async {
    homeCalls++;
    if (homeError != null) throw homeError!;
    return homeData;
  }

  /// What Events shows (board M09) and the detail by id (board M10); [eventsError] makes the list call fail.
  List<EventRow> eventRows = const [
    EventRow(id: 21, episode: 21, title: 'Your First Open Source Contribution', date: '2026-12-04', upcoming: true, registered: true, canRegister: false, status: 'registered', minutes: 0, certificate: 'dash'),
    EventRow(id: 20, episode: 20, title: 'Reading real code', date: '2026-11-27', upcoming: false, registered: true, canRegister: false, status: 'present', minutes: 52, certificate: 'download'),
    EventRow(id: 19, episode: 19, title: 'Testing basics', date: '2026-11-20', upcoming: false, registered: true, canRegister: false, status: 'partial', minutes: 22, certificate: 'needs_40'),
    EventRow(id: 18, episode: 18, title: 'Git workflows', date: '2026-11-13', upcoming: false, registered: true, canRegister: false, status: 'not_synced', minutes: 0, certificate: 'waiting'),
    EventRow(id: 17, episode: 17, title: 'Career paths', date: '2026-11-06', upcoming: false, registered: true, canRegister: false, status: 'present', minutes: 34, certificate: 'none_under_40'),
  ];
  Map<int, EventDetail?> eventDetails = {};
  Object? eventsError;
  int eventsCalls = 0;
  List<int> registeredEvents = [];
  bool registerOk = true;
  @override
  Future<List<EventRow>> events(String token) async {
    eventsCalls++;
    if (eventsError != null) throw eventsError!;
    return eventRows;
  }

  @override
  Future<EventDetail?> eventDetail(String token, int id) async => eventDetails[id];

  @override
  Future<bool> registerEvent(String token, int id) async {
    registeredEvents.add(id);
    return registerOk;
  }

  /// What Certificates shows (board M11); [certificatesError] makes the call fail; [linkFor] is the download address the server hands out (null = refused).
  CertificatesData certData = const CertificatesData(
    nameConfirmed: true,
    confirmNameUrl: 'https://one.example.test/certificates',
    linkedinHelpUrl: 'https://www.linkedin.com/help/linkedin/answer/a567169',
    certificates: [
      CertificateItem(id: 'OSF-AAAA-BBBB-2220', title: 'EP 20 – Open Source Friday Participation Certificate', sessionDate: '2026-11-27', issuedAt: '2026-11-28T08:00:00.000Z', revoked: false, linkedin: [LinkedInRow(label: 'Name', value: 'EP 20 – Open Source Friday Participation Certificate'), LinkedInRow(label: 'Credential ID', value: 'OSF-AAAA-BBBB-2220')]),
      CertificateItem(id: 'OSF-AAAA-BBBB-2216', title: 'EP 16 – Open Source Friday Participation Certificate', sessionDate: '2026-10-30', issuedAt: '2026-10-31T08:00:00.000Z', revoked: true, linkedin: []),
    ],
    pending: [PendingCertificate(episode: 21, title: 'EP 21 – Open Source Friday Participation Certificate', date: '2026-12-04')],
  );
  Object? certificatesError;
  Uri? linkFor = Uri.parse('https://one.example.test/api/mobile/certificate-file?id=x');
  List<String> linkAsked = [];
  /// Names confirmed from the phone (DC-334); the answer is toolResult. On success the next load shows the name confirmed.
  List<String> namesConfirmed = [];
  @override
  Future<ItemSaveResult> confirmCertificateName(String token, String name) async {
    namesConfirmed.add(name);
    if (toolResult.ok) certData = CertificatesData(nameConfirmed: true, confirmNameUrl: certData.confirmNameUrl, linkedinHelpUrl: certData.linkedinHelpUrl, certificates: certData.certificates, pending: certData.pending);
    return toolResult;
  }

  @override
  Future<CertificatesData> certificates(String token) async {
    if (certificatesError != null) throw certificatesError!;
    return certData;
  }

  /// What Billing shows (board M29); null = no Billing; [billingError] fails the load; [receiptFor] is the receipt address (null = refused).
  BillingData? billingData = const BillingData(
    status: 'active',
    start: '2026-12-15',
    lastDay: '2027-12-14',
    due: '2027-12-15',
    state: 'renew',
    renewedUntil: null,
    price: 1000,
    priceOn: null,
    gatewayPercent: 3,
    idCardApprovedOn: '2026-12-02',
    open: true,
    opensOn: '2027-11-15',
    renewUrl: 'https://one.example.test/renew',
    history: [
      BillingPayment(id: 'p1', on: '2026-12-15', price: 1000, status: 'PAID', kind: 'joining', receipt: true),
      BillingPayment(id: 'p2', on: '2027-12-03', price: 1000, status: 'CONFIRMING', kind: 'renewal', receipt: false),
      BillingPayment(id: 'p3', on: '2027-12-01', price: 1000, status: 'NOT_PAID', kind: 'renewal', receipt: false),
    ],
  );
  Object? billingError;
  Uri? receiptFor = Uri.parse('https://one.example.test/api/mobile/receipt-file?id=x');
  List<String> receiptAsked = [];
  @override
  Future<BillingData?> billing(String token) async {
    if (billingError != null) throw billingError!;
    return billingData;
  }

  @override
  Future<Uri?> receiptLink(String token, String paymentId) async {
    receiptAsked.add(paymentId);
    return receiptFor;
  }

  /// What Hackathons shows (boards M18, M20, M24); [hackError] fails the list, [hackDetailError] the detail; a null [hackDetailData] is "not listed".
  HackathonsData hackData = const HackathonsData(
    webUrl: 'https://one.example.test/zing',
    interests: ['Education', 'AI and ML', 'Open source', 'Beginner-friendly'],
    picks: [
      HackCard(id: 'h1', title: 'Sample Hackathon One', organizer: 'Sample Organizer', format: 'ONLINE', formatLabel: 'Online', regStatus: 'OPEN', regLabel: 'Open', startsOn: '2027-01-12', endsOn: '2027-01-14', regDeadline: '2027-01-08', beginner: true, saved: false, reasons: ['Built around education, your top interest', 'Python and web skills are what the track asks for']),
      HackCard(id: 'h2', title: 'Sample Hackathon Two', organizer: 'Sample Organizer', format: 'IN_PERSON', formatLabel: 'In person', regStatus: 'UPCOMING', regLabel: 'Upcoming', startsOn: '2027-02-08', endsOn: '2027-02-09', city: 'Chennai', beginner: false, saved: true, reasons: ['Open source track you can join as a first-timer']),
    ],
  );
  Object? hackError;
  HackDetail? hackDetailData = const HackDetail(
    webUrl: 'https://one.example.test/zing',
    card: HackCard(id: 'h1', title: 'Sample Hackathon One', organizer: 'Sample Organizer', format: 'ONLINE', formatLabel: 'Online', regStatus: 'OPEN', regLabel: 'Open', startsOn: '2027-01-12', endsOn: '2027-01-14', regDeadline: '2027-01-08', beginner: true, saved: false, reasons: ['Built around education, your top interest', 'Online, so no travel needed']),
    officialUrl: 'https://organizer.example.test/one',
    place: 'Online',
    prize: 'INR 50,000 cash prizes',
    description: 'Build something for learners.',
    rewards: [HackReward(label: 'First prize', details: 'INR 25,000')],
    ended: false,
  );
  Object? hackDetailError;
  /// What Hackathons shows beside Aha picks (boards M19, M21, M22, M23); each has its own error field.
  TeamData teamData = const TeamData(
    webUrl: 'https://one.example.test/zing',
    event: TeamEvent(id: 'h1', title: 'Sample Hackathon One', startsOn: '2027-01-12', endsOn: '2027-01-14', online: true),
    others: [(id: 'h2', title: 'Sample Hackathon Two')],
    off: false,
    total: 7,
    picks: [
      TeamPick(token: 'tok-a1', label: 'Member A1', matched: 3, needed: 4, canTake: ['Backend', 'Python'], skills: ['Python', 'SQL'], hackathonCount: 2, hackathonLast: 'Sep 2026', clubSessions: 0, sharedInterests: ['Education']),
      TeamPick(token: 'tok-b7', label: 'Member B7', matched: 2, needed: 4, canTake: ['UI/UX'], skills: ['Figma'], hackathonCount: 1, hackathonLast: 'Oct 2026', clubSessions: 9, sharedInterests: []),
    ],
  );
  Object? teamError;
  String? teamAsked;
  ConnectData connectData = const ConnectData(
    reportReasons: [(key: 'PHONE_OR_PHOTO', label: 'Asked for a phone number or photo'), (key: 'HARASSMENT', label: 'Pressure or harassment'), (key: 'SPAM', label: 'Spam or off-topic message'), (key: 'UNSAFE', label: 'Rude or unsafe behaviour'), (key: 'OTHER', label: 'Something else')],
    webUrl: 'https://one.example.test/zing',
    openRequests: 3,
    perDay: 5,
    expiryDays: 7,
    limitReached: false,
    openCount: 1,
    sent: [SentRequest(id: 's1', label: 'Member B7', hackathon: 'Sample Hackathon One', pending: true)],
    received: [ReceivedRequest(id: 'r1', hackathon: 'Sample Hackathon One', role: 'Frontend and presenting', brings: 'React, Figma', took: '1 hackathon, Sep 2026')],
    connected: [Connection(id: 'c1', name: 'Aarav K.', college: 'Sample College of Technology', linkedin: 'https://linkedin.com/in/aarav', github: 'https://github.com/aarav', discord: 'aarav_k', hackathon: 'Sample Hackathon One')],
  );
  Object? connectError;
  SavedData savedData = const SavedData(
    webUrl: 'https://one.example.test/zing',
    saved: [
      SavedHack(id: 'h1', title: 'Sample Hackathon One', formatLabel: 'Online', regStatus: 'OPEN', regLabel: 'Open', startsOn: '2027-01-12', ended: false),
      SavedHack(id: 'h4', title: 'Sample Hackathon Four', formatLabel: 'Online', regStatus: 'CLOSED', regLabel: 'Ended', startsOn: '2026-01-12', ended: true),
    ],
    interests: [
      InterestGroup(label: 'Themes', items: [InterestChip(id: 'i1', name: 'Social good', on: true), InterestChip(id: 'i2', name: 'Health', on: false)]),
      InterestGroup(label: 'Tech', items: [InterestChip(id: 'i3', name: 'AI and ML', on: true)]),
    ],
    alerts: {'alertNewMatch': true, 'alertDeadline': true, 'alertRequests': true, 'alertWeekly': false, 'quietHours': true, 'dailyCap': true},
  );
  Object? savedError;
  ZingProfileData zingData = const ZingProfileData(
    webUrl: 'https://one.example.test/zing',
    interests: [
      InterestGroup(label: 'Themes', items: [InterestChip(id: 'i1', name: 'Social good', on: true), InterestChip(id: 'i2', name: 'Health', on: false)]),
      InterestGroup(label: 'How you like to take part', items: [InterestChip(id: 'i9', name: 'Beginner-friendly', on: true)]),
    ],
    skills: 'React, research, prototyping',
    tech: 'TypeScript, Python, Figma',
    rolesHave: 'Backend, UI/UX, presenter',
    rolesLearn: 'User research',
    contribution: 'I can build the interface.',
    city: 'Chennai',
    travel: 'NEAR',
    travelOptions: [(key: 'REMOTE', label: 'Remote only'), (key: 'NEAR', label: 'Near my city'), (key: 'ANYWHERE', label: 'Anywhere in India')],
    linkedin: '',
    github: '',
    discord: '',
    useAnswers: false,
    showCard: false,
  );
  Object? zingError;

  @override
  Future<TeamData> team(String token, String? hackathonId) async {
    teamAsked = hackathonId;
    if (teamError != null) throw teamError!;
    return teamData;
  }

  /// Requests page actions (DC-333): what was sent, and the answer (toolResult).
  List<({String id, String action})> requestActions = [];
  List<({String id, String reason})> reportsMade = [];
  @override
  Future<ItemSaveResult> requestAction(String token, String id, String action) async {
    requestActions.add((id: id, action: action));
    return toolResult;
  }

  @override
  Future<ItemSaveResult> reportRequest(String token, String id, String reason) async {
    reportsMade.add((id: id, reason: reason));
    return toolResult;
  }

  /// Asking a suggested teammate (DC-328): what was sent, and the answer (toolResult).
  List<({String hackathonId, String pickToken})> teamRequestsSent = [];
  @override
  Future<ItemSaveResult> sendTeamRequest(String token, {required String hackathonId, required String pickToken}) async {
    teamRequestsSent.add((hackathonId: hackathonId, pickToken: pickToken));
    return toolResult;
  }

  /// Saving a hackathon (DC-330): what was sent; a success flips the saved flag in the picks. The answer is toolResult.
  List<({String hackathonId, bool on})> savesSent = [];
  @override
  Future<ItemSaveResult> saveHackathon(String token, {required String hackathonId, required bool on}) async {
    savesSent.add((hackathonId: hackathonId, on: on));
    if (toolResult.ok) {
      hackData = HackathonsData(webUrl: hackData.webUrl, interests: hackData.interests, picks: [for (final p in hackData.picks) p.id == hackathonId ? p.withSaved(on) : p]);
    }
    return toolResult;
  }

  @override
  Future<ConnectData> connect(String token) async {
    if (connectError != null) throw connectError!;
    return connectData;
  }

  /// Interests followed or unfollowed from Saved and alerts (DC-338); the answer is toolResult.
  List<({String id, bool on})> followed = [];
  @override
  Future<ItemSaveResult> setFollow(String token, String interestId, bool on) async {
    followed.add((id: interestId, on: on));
    if (toolResult.ok) {
      savedData = SavedData(
        webUrl: savedData.webUrl,
        saved: savedData.saved,
        alerts: savedData.alerts,
        interests: [for (final g in savedData.interests) InterestGroup(label: g.label, items: [for (final i in g.items) InterestChip(id: i.id, name: i.name, on: i.id == interestId ? on : i.on)])],
      );
    }
    return toolResult;
  }

  /// Push alert switches (DC-329): what was sent; a success changes the saved data, the answer is toolResult.
  List<({String key, bool on})> alertsSet = [];
  @override
  Future<ItemSaveResult> setZingAlert(String token, {required String key, required bool on}) async {
    alertsSet.add((key: key, on: on));
    if (toolResult.ok) savedData = SavedData(webUrl: savedData.webUrl, saved: savedData.saved, interests: savedData.interests, alerts: {...savedData.alerts, key: on});
    return toolResult;
  }

  @override
  Future<SavedData> savedHacks(String token) async {
    if (savedError != null) throw savedError!;
    return savedData;
  }

  /// Zing profiles saved from the phone (DC-337); the answer is toolResult.
  List<ZingProfileInput> zingSaved = [];
  @override
  Future<ItemSaveResult> saveZingProfile(String token, ZingProfileInput input) async {
    zingSaved.add(input);
    return toolResult;
  }

  /// Privacy switches (DC-331): what was sent; a success changes the profile. The answer is toolResult.
  List<({bool? useAnswers, bool? showCard})> consentSet = [];
  @override
  Future<ItemSaveResult> setZingConsent(String token, {bool? useAnswers, bool? showCard}) async {
    consentSet.add((useAnswers: useAnswers, showCard: showCard));
    if (toolResult.ok) zingData = zingData.withConsent(useAnswers: useAnswers, showCard: showCard);
    return toolResult;
  }

  @override
  Future<ZingProfileData> zingProfile(String token) async {
    if (zingError != null) throw zingError!;
    return zingData;
  }

  @override
  Future<HackathonsData> hackathons(String token) async {
    if (hackError != null) throw hackError!;
    return hackData;
  }

  @override
  Future<HackDetail?> hackathon(String token, String id) async {
    if (hackDetailError != null) throw hackDetailError!;
    return hackDetailData;
  }

  /// What Skills shows (boards M14 to M17); null = not open to this account; [skillsError] fails the load.
  SkillsData? skillsData = const SkillsData(
    webUrl: 'https://one.example.test/student',
    newRoles: 3,
    suggested: [Suggestion(title: 'SQL', body: 'Your project "Sales dashboard" maps to this skill'), Suggestion(title: 'Git and GitHub', body: 'You attended EP 20 Reading real code')],
    target: SkillTarget(name: 'Data Analyst', percent: 62, met: 7, total: 12, gaps: 5),
    mySkills: [SkillLine(name: 'Python', level: 'Intermediate'), SkillLine(name: 'Excel', level: 'Beginner'), SkillLine(name: 'SQL', level: null)],
    completeness: 70,
    sections: [
      ProfileRow(id: 'personal', title: 'Personal details', sub: 'Name, contact, location', percent: 100, count: null, verb: 'Edit'),
      ProfileRow(id: 'about', title: 'Headline & summary', sub: 'Your one-line pitch and summary', percent: 50, count: null, verb: 'Edit'),
      ProfileRow(id: 'education', title: 'Education', sub: 'Degree, college, year', percent: 100, count: null, verb: 'Edit'),
      ProfileRow(id: 'skills', title: 'Skills', sub: 'Skills and levels from the ontology', percent: 100, count: 9, verb: 'Edit'),
      ProfileRow(id: 'projects', title: 'Projects', sub: 'What you built', percent: 100, count: 2, verb: 'Add project'),
      ProfileRow(id: 'internships', title: 'Internships', sub: 'Where you worked', percent: 100, count: 1, verb: 'Add internship'),
      ProfileRow(id: 'accomplishments', title: 'Accomplishments', sub: 'Awards and achievements', percent: 0, count: 0, verb: 'Add'),
      ProfileRow(id: 'certifications', title: 'Certifications', sub: 'Courses and credentials', percent: 0, count: 0, verb: 'Add'),
      ProfileRow(id: 'tools', title: 'Tools', sub: 'Software you use', percent: 100, count: 2, verb: 'Add'),
      ProfileRow(id: 'resume', title: 'Resume', sub: 'Upload or build a resume', percent: 0, count: null, verb: 'Upload'),
    ],
    gaps: [GapLine(code: 'SQL', name: 'SQL', needed: 'Intermediate', you: null, neededLevel: 3, youLevel: 0), GapLine(code: 'XLS', name: 'Excel', needed: 'Advanced', you: 'Beginner', neededLevel: 4, youLevel: 1)],
    levels: [CareerLevel(n: 1, name: 'Beginner'), CareerLevel(n: 2, name: 'Basic'), CareerLevel(n: 3, name: 'Intermediate'), CareerLevel(n: 4, name: 'Advanced'), CareerLevel(n: 5, name: 'Expert'), CareerLevel(n: 6, name: 'Master')],
    roadmap: [RoadStep(text: 'Learn spreadsheets', done: true), RoadStep(text: 'Learn SQL basics', done: false)],
    sessions: [PlanSession(id: 24, episode: 24, title: 'Data in the open'), PlanSession(id: 26, episode: 26, title: 'SQL for everyone')],
    internships: [
      InternshipItem(id: 'a1b2c3d4-0000-4000-8000-000000000001', title: 'Data Analyst Intern', company: 'Sample Company', mentor: 'Sample Mentor', week: 6, weeks: 12, startDate: '2026-11-06', reports: [
        WeekReport(weekNo: 6, state: 'upcoming', due: '2026-12-11', feedback: null),
        WeekReport(weekNo: 5, state: 'submitted', due: '2026-12-04', feedback: null),
        WeekReport(weekNo: 4, state: 'accepted', due: '2026-11-27', feedback: 'Good work'),
      ]),
    ],
  );
  Object? skillsError;
  @override
  Future<SkillsData?> skills(String token) async {
    if (skillsError != null) throw skillsError!;
    return skillsData;
  }

  /// What Notifications shows (board M13); none by default so other screens draw no badge.
  NotesData notesData = const NotesData(count: 0, items: []);
  Object? notesError;
  bool notesClearOk = true;
  int notesCleared = 0;
  @override
  Future<NotesData> notifications(String token) async {
    if (notesError != null) throw notesError!;
    return notesData;
  }

  @override
  Future<bool> clearNotifications(String token) async {
    if (notesClearOk) notesCleared++;
    return notesClearOk;
  }

  /// What Renew shows (boards M26 to M28); null = no renewal of their own; [renewalError] fails the load.
  RenewalData? renewalData = const RenewalData(
    state: 'renew',
    joinedOn: '2026-12-15',
    due: '2027-12-15',
    newLastDay: '2028-12-14',
    termKind: 'active',
    daysLeft: 30,
    renewedUntil: null,
    passOutYear: 2030,
    yearOfStudy: '2nd year',
    yearOptions: ['2nd year', '3rd year', '4th year', 'Passed out'],
    claim: null,
    quote: RenewalQuote(tier: 'STUDYING', price: 1000, gatewayPercent: 3),
    canPay: true,
  );
  Object? renewalError;
  /// When set, the renewal load waits for it (to look at the loading state).
  Completer<void>? renewalHold;
  RenewalActionResult cardResult = const RenewalActionResult(ok: true);
  List<String> cardsSent = [];
  int claimsWithdrawn = 0;
  PayStart payStart = PayStart(id: 'r1', url: Uri.parse('https://pay.example.test/renew?ref=r1'));
  List<String> paidYears = [];
  List<PaymentStatus?> paymentStatuses = [const PaymentStatus(status: 'PAID', renewedUntil: '2028-12-14', termStart: '2027-12-15')];
  @override
  Future<RenewalData?> renewal(String token) async {
    if (renewalHold != null) await renewalHold!.future;
    if (renewalError != null) throw renewalError!;
    return renewalData;
  }

  @override
  Future<RenewalActionResult> sendIdCard(String token, {required String degreeLevel, required String fileName, required List<int> bytes}) async {
    cardsSent.add('$degreeLevel|$fileName|${bytes.length}');
    return cardResult;
  }

  @override
  Future<RenewalActionResult> withdrawIdCard(String token) async {
    claimsWithdrawn++;
    return const RenewalActionResult(ok: true);
  }

  @override
  Future<PayStart> startPayment(String token, String yearOfStudy) async {
    paidYears.add(yearOfStudy);
    return payStart;
  }

  @override
  Future<PaymentStatus?> paymentStatus(String token, String id) async => paymentStatuses.isEmpty ? null : (paymentStatuses.length > 1 ? paymentStatuses.removeAt(0) : paymentStatuses.first);

  /// What Tips and hall of fame shows (board M12); [communityError] fails the load.
  CommunityData communityData = const CommunityData(
    tips: [
      CommunityTip(text: 'Read the tests before you read the code. They tell you what the author promised.', episode: 20),
      CommunityTip(text: 'Make your first pull request a documentation fix.', episode: 21),
      CommunityTip(text: 'Small commits are easier to review and easier to revert.', episode: 19),
    ],
    hallEpisode: 20,
    awards: [
      CommunityAward(label: 'First to register', name: 'Student A', college: 'Sample College'),
      CommunityAward(label: 'Stayed the longest', name: 'Student B', college: 'Sample College'),
      CommunityAward(label: 'Interacted the most', name: 'Student C', college: 'Sample College'),
    ],
  );
  Object? communityError;
  @override
  Future<CommunityData> community(String token) async {
    if (communityError != null) throw communityError!;
    return communityData;
  }

  /// What Passport shows (board M25); [passportError] fails the load; [passportFile] is the PDF address (null = refused).
  PassportData passportData = const PassportData(
    status: 'active',
    renewUrl: 'https://one.example.test/renew',
    passportId: 'DOSCLUB-PASS-7K4Q-9M2X',
    statusUrl: 'https://osf.example.test/verify/passport/DOSCLUB-PASS-7K4Q-9M2X',
    name: 'Meena Ramesh',
    line: 'Sample College of Engineering · B.E. Computer Science and Engineering · 3rd year',
    memberSince: '2026-12-04',
    sessions: [
      PassportSession(id: 's20', title: 'EP 20 · Reading real code', date: '2026-11-27', certificateId: 'OSF-EP20-S0001'),
      PassportSession(id: 's16', title: 'EP 16 · Open source licences', date: '2026-10-30', certificateId: 'OSF-EP16-S0001'),
      PassportSession(id: 's15', title: 'EP 15 · Issues and pull requests', date: '2026-10-23', certificateId: 'OSF-EP15-S0001'),
      PassportSession(id: 's14', title: 'EP 14 · Reading documentation', date: '2026-10-16', certificateId: 'OSF-EP14-S0001'),
      PassportSession(id: 's13', title: 'EP 13 · Testing basics', date: '2026-10-09', certificateId: 'OSF-EP13-S0001'),
    ],
    certificates: 5,
    skills: [
      PassportSkill(name: 'Python', label: 'Verified by DOS Club', source: 'Skills → Internships'),
      PassportSkill(name: 'SQL', label: 'Self-reported', source: 'Skills → My profile'),
    ],
    certs: [PassportCertificate(certificateId: 'OSF-EP20-S0001', session: 'EP 20 · Reading real code', speaker: 'Sample Speaker, Software Engineer')],
    hackathons: [PassportHackathon(title: 'Sample Hackathon One', role: 'Backend, took part', date: 'Dec 2026')],
    canDownload: true,
  );
  Object? passportError;
  Uri? passportFile = Uri.parse('https://one.example.test/api/mobile/passport-file?id=x');
  int passportFileAsked = 0;
  @override
  Future<PassportData> passport(String token) async {
    if (passportError != null) throw passportError!;
    return passportData;
  }

  Object? passportStatusError;
  int passportStatusAsked = 0;
  PassportStatusInfo passportStatusInfo = const PassportStatusInfo(status: 'active', passportId: 'DOSCLUB-PASS-7K4Q-9M2X', issuedAt: '2026-12-04T08:00:00.000Z');
  @override
  Future<PassportStatusInfo> passportStatus(String token) async {
    passportStatusAsked++;
    if (passportStatusError != null) throw passportStatusError!;
    return passportStatusInfo;
  }

  @override
  Future<Uri?> passportFileLink(String token) async {
    passportFileAsked++;
    return passportFile;
  }

  /// What My profile shows (board M30); [profileError] fails the load; [saveResult] is the server's answer to Save changes; [saved] lists what was sent.
  ProfileData profileData = const ProfileData(name: 'Meena Ramesh', email: 'meena.r@example.test', mobile: '9000000001', college: 'Sample College of Engineering', yearOfStudy: '2nd year', passOutYear: 2030, degree: 'B.E.', department: 'Computer Science and Engineering', linkedinUrl: 'https://linkedin.com/in/example', githubUrl: 'https://github.com/example', whatsappOptIn: false);
  Object? profileError;
  ProfileSaveResult saveResult = const ProfileSaveResult(ok: true);
  final List<ProfileEdit> saved = [];
  @override
  Future<ProfileData> profile(String token) async {
    if (profileError != null) throw profileError!;
    return profileData;
  }

  /// Weekly report (DC-327): what was sent, and the answer.
  List<({String assignmentId, int weekNo, String note, String fileName, int size})> reportsSent = [];
  ReportSent reportAnswer = const ReportSent(ItemSaveResult(ok: true));
  @override
  Future<ReportSent> sendReport(String token, {required String assignmentId, required int weekNo, required String note, required String fileName, required Uint8List bytes}) async {
    reportsSent.add((assignmentId: assignmentId, weekNo: weekNo, note: note, fileName: fileName, size: bytes.length));
    return reportAnswer;
  }

  /// Target role (DC-325): the role now set, the roles every search finds, the words asked and the roles saved (null = cleared).
  TargetRoleData targetRoleData = const TargetRoleData(current: RoleChoice(id: 'r1', name: 'Software Engineer', category: ''), query: '', roles: [RoleChoice(id: 'r1', name: 'Software Engineer', category: 'Engineering'), RoleChoice(id: 'r2', name: 'QA / SDET Engineer', category: 'Quality'), RoleChoice(id: 'r3', name: 'UX Designer', category: 'Design')]);
  List<String> targetRoleQueries = [];
  List<String?> targetRoleSaved = [];
  @override
  Future<TargetRoleData> targetRole(String token, String query) async {
    targetRoleQueries.add(query);
    final q = query.trim().toLowerCase();
    return TargetRoleData(current: targetRoleData.current, query: query, roles: [for (final r in targetRoleData.roles) if (q.isEmpty || r.name.toLowerCase().contains(q) || (q == 'tester' && r.id == 'r2')) r]);
  }

  @override
  Future<ItemSaveResult> saveTargetRole(String token, String? roleId) async {
    targetRoleSaved.add(roleId);
    return toolResult;
  }

  /// Headline and summary (DC-320): what is on record, what was saved, and the answer to a change.
  AboutData aboutData = const AboutData(headline: 'Final-year CSE student skilled in Python', summary: 'I build small tools for my college club.', maxHeadline: 250, maxSummary: 2000);
  List<AboutInput> aboutSaved = [];
  @override
  Future<AboutData> about(String token) async => aboutData;
  @override
  Future<ItemSaveResult> saveAbout(String token, AboutInput input) async {
    aboutSaved.add(input);
    return toolResult;
  }

  /// Personal details (DC-319): what is on record, what was saved, and the answer to a change.
  PersonalData personalData = const PersonalData(
    genders: [NamedValue(value: 'MALE', label: 'Male'), NamedValue(value: 'FEMALE', label: 'Female'), NamedValue(value: 'OTHER', label: 'Other'), NamedValue(value: 'PREFER_NOT_TO_SAY', label: 'Prefer not to say')],
    records: [NamedValue(value: 'Meena Ramesh', label: 'Name'), NamedValue(value: 'meena.r@college.example.test', label: 'Email'), NamedValue(value: '9000000091', label: 'Mobile'), NamedValue(value: 'Sample College of Engineering', label: 'College'), NamedValue(value: 'B.E. · CSE', label: 'Degree'), NamedValue(value: '2029', label: 'Graduating')],
    gender: 'FEMALE',
    dateOfBirth: '2004-06-15',
    city: 'Chennai',
    state: 'Tamil Nadu',
    hometown: 'Madurai',
    languages: [LanguageEntry(name: 'English', read: true, write: true, speak: true), LanguageEntry(name: 'Tamil', read: true, write: false, speak: true)],
  );
  List<PersonalInput> personalSaved = [];
  @override
  Future<PersonalData> personal(String token) async => personalData;
  @override
  Future<ItemSaveResult> savePersonal(String token, PersonalInput input) async {
    personalSaved.add(input);
    return toolResult;
  }

  /// Accomplishments (DC-318): the list, what was saved or deleted, and the answer to a change.
  AccomplishmentsData accomplishmentsData = const AccomplishmentsData(
    max: 20,
    types: [NamedValue(value: 'AWARD', label: 'Award / scholarship'), NamedValue(value: 'HACKATHON', label: 'Hackathon / competition'), NamedValue(value: 'PUBLICATION', label: 'Publication / paper'), NamedValue(value: 'OPEN_SOURCE', label: 'Open-source contribution'), NamedValue(value: 'VOLUNTEERING', label: 'Volunteering / leadership'), NamedValue(value: 'OTHER', label: 'Other')],
    items: [
      AccomplishmentEntry(id: 'a1', type: 'HACKATHON', title: 'Winner, Smart India Hackathon 2026', issuer: 'Ministry of Education', date: '2026-09-12', url: 'https://example.test/sih', description: 'Led a team of six to build a bus tracking app.'),
      AccomplishmentEntry(id: 'a2', type: 'AWARD', title: 'Merit scholarship', issuer: null, date: null, url: null, description: null),
    ],
  );
  List<(String?, AccomplishmentInput)> accomplishmentsSaved = [];
  List<String> accomplishmentsDeleted = [];
  @override
  Future<AccomplishmentsData> accomplishments(String token) async => accomplishmentsData;
  @override
  Future<ItemSaveResult> saveAccomplishment(String token, {String? id, required AccomplishmentInput input}) async {
    accomplishmentsSaved.add((id, input));
    return toolResult;
  }

  @override
  Future<ItemSaveResult> deleteAccomplishment(String token, String id) async {
    accomplishmentsDeleted.add(id);
    return toolResult;
  }

  /// Certifications (DC-317): the list, what was saved or deleted, and the answer to a change.
  CertificationsData certificationsData = const CertificationsData(
    max: 20,
    catalog: [CatalogSkill(code: 'PY', name: 'Python', category: 'Programming'), CatalogSkill(code: 'SQL', name: 'SQL', category: 'Data'), CatalogSkill(code: 'FIG', name: 'Figma', category: 'Design')],
    items: [
      CertificationEntry(id: 'c1', name: 'Cloud Practitioner', issuer: 'AWS', issueDate: '2026-03-15', expiryDate: '2029-03-15', noExpiry: false, credentialId: 'ABC-123', url: 'https://example.test/verify/abc', skillCodes: ['PY']),
      CertificationEntry(id: 'c2', name: 'Python for Everybody', issuer: 'NPTEL', issueDate: '2025-11-01', expiryDate: null, noExpiry: true, credentialId: null, url: null, skillCodes: []),
    ],
  );
  List<(String?, CertificationInput)> certificationsSaved = [];
  List<String> certificationsDeleted = [];
  @override
  Future<CertificationsData> certifications(String token) async => certificationsData;
  @override
  Future<ItemSaveResult> saveCertification(String token, {String? id, required CertificationInput input}) async {
    certificationsSaved.add((id, input));
    return toolResult;
  }

  @override
  Future<ItemSaveResult> deleteCertification(String token, String id) async {
    certificationsDeleted.add(id);
    return toolResult;
  }

  /// Internships (DC-316): the list, what was saved or deleted, and the answer to a change.
  InternshipsData internshipsData = const InternshipsData(
    max: 10,
    workModes: [NamedValue(value: 'ONSITE', label: 'On-site'), NamedValue(value: 'HYBRID', label: 'Hybrid'), NamedValue(value: 'REMOTE', label: 'Remote')],
    catalog: [CatalogSkill(code: 'PY', name: 'Python', category: 'Programming'), CatalogSkill(code: 'SQL', name: 'SQL', category: 'Data'), CatalogSkill(code: 'FIG', name: 'Figma', category: 'Design')],
    items: [InternshipEntry(id: 'i1', organisation: 'Sample Tech Pvt Ltd', role: 'Software intern', location: 'Chennai', workMode: 'HYBRID', startMonth: '2026-06', endMonth: '2026-08', stipendMonthly: 10000, description: 'Built reports for the support team and fixed small bugs in the portal.', skillCodes: ['PY'])],
  );
  List<(String?, InternshipInput)> internshipsSaved = [];
  List<String> internshipsDeleted = [];
  @override
  Future<InternshipsData> internships(String token) async => internshipsData;
  @override
  Future<ItemSaveResult> saveInternship(String token, {String? id, required InternshipInput input}) async {
    internshipsSaved.add((id, input));
    return toolResult;
  }

  @override
  Future<ItemSaveResult> deleteInternship(String token, String id) async {
    internshipsDeleted.add(id);
    return toolResult;
  }

  /// Education (DC-315): the list, what was saved or deleted, and the answer to a change.
  EducationData educationData = const EducationData(
    max: 8,
    levels: [NamedValue(value: 'CLASS_10', label: 'Class 10'), NamedValue(value: 'CLASS_12', label: 'Class 12'), NamedValue(value: 'DIPLOMA', label: 'Diploma'), NamedValue(value: 'UG', label: 'Graduation (UG)'), NamedValue(value: 'PG', label: 'Post-graduation (PG)'), NamedValue(value: 'DOCTORATE', label: 'Doctorate'), NamedValue(value: 'OTHER', label: 'Other')],
    gradings: [NamedValue(value: 'PERCENTAGE', label: 'Percentage'), NamedValue(value: 'CGPA_10', label: 'CGPA (out of 10)'), NamedValue(value: 'CGPA_4', label: 'CGPA (out of 4)'), NamedValue(value: 'PASS', label: 'Pass / Fail')],
    items: [
      EducationItem(id: 'e1', level: 'UG', institution: 'Sample College of Engineering', board: 'Anna University', course: 'B.E.', specialization: 'Computer Science', medium: null, startYear: 2025, endYear: 2029, ongoing: true, gradingSystem: 'CGPA_10', score: 8.4),
      EducationItem(id: 'e2', level: 'CLASS_12', institution: 'Sample Higher Secondary School', board: 'State Board', course: null, specialization: null, medium: 'English', startYear: 2023, endYear: 2025, ongoing: false, gradingSystem: 'PERCENTAGE', score: 91.5),
    ],
  );
  List<(String?, EducationInput)> educationSaved = [];
  List<String> educationDeleted = [];
  @override
  Future<EducationData> education(String token) async => educationData;
  @override
  Future<ItemSaveResult> saveEducation(String token, {String? id, required EducationInput input}) async {
    educationSaved.add((id, input));
    return toolResult;
  }

  @override
  Future<ItemSaveResult> deleteEducation(String token, String id) async {
    educationDeleted.add(id);
    return toolResult;
  }

  /// Projects (DC-314): the list, what was saved or deleted, and the answer to a change.
  ProjectsData projectsData = const ProjectsData(
    max: 10,
    types: [ProjectType(value: 'ACADEMIC', label: 'Academic'), ProjectType(value: 'PERSONAL', label: 'Personal'), ProjectType(value: 'INTERNSHIP', label: 'Internship'), ProjectType(value: 'OPEN_SOURCE', label: 'Open source'), ProjectType(value: 'HACKATHON', label: 'Hackathon')],
    catalog: [CatalogSkill(code: 'PY', name: 'Python', category: 'Programming'), CatalogSkill(code: 'SQL', name: 'SQL', category: 'Data'), CatalogSkill(code: 'FIG', name: 'Figma', category: 'Design')],
    items: [ProjectItem(id: 'p1', title: 'College event portal', description: 'Built the sign-up and check-in pages for the college events.', url: 'https://github.com/example/portal', skillCodes: ['PY'], projectType: 'ACADEMIC', role: 'Backend developer', startMonth: '2026-06', endMonth: '2026-09')],
  );
  List<(String?, ProjectInput)> projectsSaved = [];
  List<String> projectsDeleted = [];
  @override
  Future<ProjectsData> projects(String token) async => projectsData;
  @override
  Future<ItemSaveResult> saveProject(String token, {String? id, required ProjectInput input}) async {
    projectsSaved.add((id, input));
    return toolResult;
  }

  @override
  Future<ItemSaveResult> deleteProject(String token, String id) async {
    projectsDeleted.add(id);
    return toolResult;
  }

  /// Skills with levels (DC-313).
  SkillLevelsData levelsData = const SkillLevelsData(
    levels: [LevelName(n: 1, name: 'Awareness'), LevelName(n: 2, name: 'Beginner'), LevelName(n: 3, name: 'Working'), LevelName(n: 4, name: 'Proficient'), LevelName(n: 5, name: 'Advanced'), LevelName(n: 6, name: 'Expert')],
    skills: [MySkill(code: 'PY', name: 'Python', self: 3, verified: 4), MySkill(code: 'SQL', name: 'SQL', self: 2, verified: null)],
    catalog: [CatalogSkill(code: 'PY', name: 'Python', category: 'Programming'), CatalogSkill(code: 'SQL', name: 'SQL', category: 'Data'), CatalogSkill(code: 'FIG', name: 'Figma', category: 'Design'), CatalogSkill(code: 'AWS', name: 'AWS', category: 'Cloud')],
  );
  List<(String, int)> levelsSaved = [];
  @override
  Future<SkillLevelsData> skillLevels(String token) async => levelsData;
  @override
  Future<ItemSaveResult> saveSkillLevel(String token, {required String code, required int level}) async {
    levelsSaved.add((code, level));
    return toolResult;
  }

  /// Key skills and tools (DC-312): the list, what was saved or deleted, and the answer to a change.
  List<ToolItem> toolItems = [const ToolItem(id: 't1', name: 'Python', version: '3.12', experienceMonths: 18, lastUsedYear: 2026), const ToolItem(id: 't2', name: 'Git', version: null, experienceMonths: 0, lastUsedYear: null)];
  ItemSaveResult toolResult = const ItemSaveResult(ok: true);
  List<(String?, ToolInput)> toolsSaved = [];
  List<String> toolsDeleted = [];
  @override
  Future<ToolList> tools(String token) async => ToolList(items: toolItems, max: 30);
  @override
  Future<ItemSaveResult> saveTool(String token, {String? id, required ToolInput input}) async {
    toolsSaved.add((id, input));
    return toolResult;
  }

  @override
  Future<ItemSaveResult> deleteTool(String token, String id) async {
    toolsDeleted.add(id);
    return toolResult;
  }

  /// Board M03: what the form shows, what was sent, and the answer to Save and continue.
  RegistrationForm registrationFormData = const RegistrationFormOpen(
    fullName: 'Meena Ramesh',
    college: 'Sample College of Engineering',
    collegeLocked: true,
    email: 'meena.r@gmail.com',
    mobile: '',
    years: ['1st year', '2nd year', '3rd year', '4th year'],
    lockedYearOfStudy: null,
    courseStartYear: null,
    passOutYear: null,
    lockedPassOutYear: null,
    degrees: [RegistrationOption('d1', 'B.E.'), RegistrationOption('d2', 'B.Sc.')],
    departments: [RegistrationOption('p1', 'Computer Science'), RegistrationOption('p2', 'Physics')],
    links: {'d1': ['p1'], 'd2': ['p2']},
  );
  RegistrationResult registerResult = const RegistrationResult(ok: true);
  List<RegistrationInput> registered = [];
  @override
  Future<RegistrationForm> registrationForm(String token) async => registrationFormData;
  @override
  Future<RegistrationResult> register(String token, RegistrationInput input) async {
    registered.add(input);
    return registerResult;
  }

  @override
  Future<ProfileSaveResult> saveProfile(String token, ProfileEdit edit) async {
    saved.add(edit);
    return saveResult;
  }

  Uint8List? previewBytes;
  Completer<void>? previewWait;
  List<String> certPreviewAsked = [];
  @override
  Future<Uint8List?> certificatePreview(String token, String id) async {
    certPreviewAsked.add(id);
    await previewWait?.future;
    return previewBytes;
  }

  @override
  Future<Uri?> certificateLink(String token, String id, String kind) async {
    linkAsked.add('$id/$kind');
    return linkFor;
  }

  @override
  String get host => 'one.example.test';
  InvitePreview? preview = const InvitePreview(college: 'Sample College of Engineering', maskedEmail: 'm*****r@gmail.com');
  List<SignInSpeaker> speakers = const [];
  @override
  Future<List<SignInSpeaker>> signInSpeakers() async => speakers;

  String? previewAsked;
  @override
  Future<InvitePreview?> invitePreview(String token) async {
    previewAsked = token;
    return token == 'good-invite' ? preview : null;
  }

  String? lastChallenge;
  String? lastProvider;
  String? lastInvite;
  Granted? grant = Granted(token: 'tok-1', expiresAt: DateTime.utc(2027, 1, 12));
  MeResult meResult = const MeResult.ok(Me(id: 'm1', name: 'Meena Test', email: 'meena@college.example.test'));
  String? exchangedVerifier;
  String? loggedOut;
  Map<String, String?>? reminded;
  bool remindOk = true;

  @override
  Uri startUrl({required String provider, required String challenge, required String state, String? invite}) {
    lastChallenge = challenge;
    lastProvider = provider;
    lastInvite = invite;
    return Uri.parse('https://one.example.test/api/mobile/auth/start?state=$state');
  }

  @override
  Future<Granted?> exchange({required String code, required String verifier}) async {
    exchangedVerifier = verifier;
    return code == 'good' ? grant : null;
  }

  /// Sign in with Apple (DC-372): null means the server refused the token.
  Map<String, String>? appleReply;
  String? appleToken;
  @override
  Future<Map<String, String>?> apple({required String identityToken, required String challenge, String? invite}) async {
    appleToken = identityToken;
    lastChallenge = challenge;
    lastInvite = invite;
    return appleReply;
  }

  @override
  Future<MeResult> me(String token) async => meResult;
  @override
  Future<void> logout(String token) async => loggedOut = token;
  @override
  Future<bool> remindMe({String? code, String? verifier, String? token}) async {
    reminded = {'code': code, 'verifier': verifier, 'token': token};
    return remindOk;
  }
}

/// Plays the server's last redirect: reads the app's own state out of the start URL and answers with [reply].
class FakeBrowser implements BrowserSignIn {
  FakeBrowser(this.reply);
  final Map<String, String> Function() reply;
  bool cancel = false;
  bool wrongState = false;
  @override
  Future<Uri?> run(Uri url) async {
    if (cancel) return null;
    final state = wrongState ? 'someone-elses-state-value' : url.queryParameters['state']!;
    return Uri(scheme: appScheme, host: 'auth', queryParameters: {...reply(), 'state': state});
  }
}

ProviderContainer make(FakeApi api, MemoryStore store, FakeBrowser browser) {
  final c = ProviderContainer(overrides: [
    apiProvider.overrideWithValue(api),
    sessionStoreProvider.overrideWithValue(store),
    browserProvider.overrideWithValue(browser),
  ]);
  addTearDown(c.dispose);
  return c;
}


class MemoryLockStore implements LockPrefsStore {
  MemoryLockStore([this.prefs = const LockPrefs()]);
  LockPrefs prefs;
  bool cleared = false;
  @override
  Future<LockPrefs> read() async => prefs;
  @override
  Future<void> write(LockPrefs v) async => prefs = v;
  @override
  Future<void> clear() async {
    cleared = true;
    prefs = const LockPrefs();
  }
}

/// Answers the phone's fingerprint, face or passcode check from a list.
class FakeDeviceAuth implements DeviceAuth {
  FakeDeviceAuth([List<DeviceAuthResult>? answers]) : answers = answers ?? [];
  final List<DeviceAuthResult> answers;
  bool supported = true;
  final List<bool> asked = []; // biometricOnly of each ask
  @override
  Future<bool> isSupported() async => supported;
  @override
  Future<DeviceAuthResult> authenticate({required bool biometricOnly, required String reason}) async {
    asked.add(biometricOnly);
    return answers.isEmpty ? DeviceAuthResult.success : answers.removeAt(0);
  }
}

/// Lock settings and the phone check for widget tests. The default has been offered already, so tests reach Home.
List<Override> lockOverrides({Duration splash = Duration.zero, bool introSeen = true, LockPrefs prefs = const LockPrefs(offered: true), FakeDeviceAuth? device, MemoryLockStore? store}) => [
      splashDurationProvider.overrideWithValue(splash),
      introSeenProvider.overrideWith(() => FakeIntroSeen(introSeen)),
      lockPrefsStoreProvider.overrideWithValue(store ?? MemoryLockStore(prefs)),
      deviceAuthProvider.overrideWithValue(device ?? FakeDeviceAuth()),
    ];

/// A picker that gives the card it was told to, or nothing (the student closed the camera).
class FakeIdCardPicker implements IdCardPicker {
  FakeIdCardPicker([this.card]);
  PickedCard? card;
  List<IdCardSource> asked = [];
  @override
  Future<PickedCard?> pick(IdCardSource source) async {
    asked.add(source);
    return card;
  }
}

/// The intro-seen flag without the phone's storage.
class FakeIntroSeen extends IntroSeen {
  FakeIntroSeen(this.initial);
  final bool initial;
  @override
  bool? build() => initial;
  @override
  Future<void> markSeen() async => state = true;
}
