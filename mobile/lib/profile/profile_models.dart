/// `/api/mobile/profile` for board M30 (DC-293).
class ProfileData {
  const ProfileData({
    required this.name,
    required this.email,
    required this.mobile,
    required this.college,
    required this.yearOfStudy,
    required this.passOutYear,
    required this.degree,
    required this.department,
    required this.linkedinUrl,
    required this.githubUrl,
    required this.whatsappOptIn,
  });
  final String name, email;
  final String? mobile, college, yearOfStudy, degree, department, linkedinUrl, githubUrl;
  final int? passOutYear;
  final bool whatsappOptIn;

  bool get linksMissing => (linkedinUrl ?? '').isEmpty; // GitHub is optional (DC-294)

  factory ProfileData.fromJson(Map<String, dynamic> j) => ProfileData(
        name: j['name'] as String,
        email: j['email'] as String,
        mobile: j['mobile'] as String?,
        college: j['college'] as String?,
        yearOfStudy: j['yearOfStudy'] as String?,
        passOutYear: j['passOutYear'] as int?,
        degree: j['degree'] as String?,
        department: j['department'] as String?,
        linkedinUrl: j['linkedinUrl'] as String?,
        githubUrl: j['githubUrl'] as String?,
        whatsappOptIn: j['whatsappOptIn'] as bool,
      );
}

/// What the phone may change.
class ProfileEdit {
  const ProfileEdit({required this.mobile, required this.linkedinUrl, required this.githubUrl, required this.whatsappOptIn});
  final String mobile, linkedinUrl, githubUrl;
  final bool whatsappOptIn;
  Map<String, Object> toJson() => {'mobile': mobile, 'linkedinUrl': linkedinUrl, 'githubUrl': githubUrl, 'whatsappOptIn': whatsappOptIn};
}

/// The server's answer to Save changes: [ok], or the message for each field it refused.
class ProfileSaveResult {
  const ProfileSaveResult({required this.ok, this.fields = const {}, this.unreachable = false});
  final bool ok;
  final Map<String, String> fields;
  final bool unreachable;
}
