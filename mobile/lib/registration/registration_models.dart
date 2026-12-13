/// Board M03 (First-time registration), DC-306. What the form needs, from /api/mobile/registration.
sealed class RegistrationForm {
  const RegistrationForm();

  factory RegistrationForm.fromJson(Map<String, dynamic> j) => switch (j['state']) {
        'form' => RegistrationFormOpen.fromJson(j),
        'website' => const RegistrationOnWebsite(),
        _ => const RegistrationComplete(),
      };
}

/// Nothing left to ask.
class RegistrationComplete extends RegistrationForm {
  const RegistrationComplete();
}

/// Registered earlier and only the two years are missing: finished on the website (OQ-330).
class RegistrationOnWebsite extends RegistrationForm {
  const RegistrationOnWebsite();
}

class RegistrationOption {
  const RegistrationOption(this.id, this.name);
  final String id, name;
}

class RegistrationFormOpen extends RegistrationForm {
  const RegistrationFormOpen({
    required this.fullName,
    required this.college,
    required this.collegeLocked,
    required this.email,
    required this.mobile,
    required this.years,
    required this.lockedYearOfStudy,
    required this.courseStartYear,
    required this.passOutYear,
    required this.lockedPassOutYear,
    required this.degrees,
    required this.departments,
    required this.links,
  });
  final String fullName, college, email, mobile;
  final bool collegeLocked;
  final List<String> years;
  final String? lockedYearOfStudy;
  final int? courseStartYear, passOutYear, lockedPassOutYear;
  final List<RegistrationOption> degrees, departments;
  final Map<String, List<String>> links;

  /// The departments offered for a degree; a degree with no list offers every department (the web's rule).
  List<RegistrationOption> departmentsFor(String? degreeId) {
    final offered = degreeId == null ? null : links[degreeId];
    return offered == null ? departments : [for (final d in departments) if (offered.contains(d.id)) d];
  }

  factory RegistrationFormOpen.fromJson(Map<String, dynamic> j) {
    List<RegistrationOption> opts(Object? v) => [for (final o in (v as List)) RegistrationOption((o as Map)['id'] as String, o['name'] as String)];
    return RegistrationFormOpen(
      fullName: j['fullName'] as String,
      college: j['college'] as String,
      collegeLocked: j['collegeLocked'] as bool,
      email: j['email'] as String,
      mobile: j['mobile'] as String,
      years: [for (final y in (j['years'] as List)) y as String],
      lockedYearOfStudy: j['lockedYearOfStudy'] as String?,
      courseStartYear: j['courseStartYear'] as int?,
      passOutYear: j['passOutYear'] as int?,
      lockedPassOutYear: j['lockedPassOutYear'] as int?,
      degrees: opts(j['degrees']),
      departments: opts(j['departments']),
      links: {for (final e in (j['links'] as Map<String, dynamic>).entries) e.key: [for (final d in (e.value as List)) d as String]},
    );
  }
}

/// What the student typed.
class RegistrationInput {
  const RegistrationInput({
    required this.fullName,
    required this.mobile,
    required this.yearOfStudy,
    required this.courseStartYear,
    required this.passOutYear,
    required this.degreeId,
    required this.departmentId,
    required this.college,
    required this.whatsappOptIn,
    required this.consent,
  });
  final String fullName, mobile, yearOfStudy, degreeId, departmentId, college;
  final int? courseStartYear, passOutYear;
  final bool whatsappOptIn, consent;

  Map<String, Object?> toJson() => {
        'fullName': fullName,
        'mobile': mobile,
        'yearOfStudy': yearOfStudy,
        'courseStartYear': courseStartYear,
        'passOutYear': passOutYear,
        'degreeId': degreeId,
        'departmentId': departmentId,
        'college': college,
        'whatsappOptIn': whatsappOptIn,
        'consent': consent,
      };
}

/// The server's answer: [ok], or the message for each field it refused.
class RegistrationResult {
  const RegistrationResult({required this.ok, this.errors = const {}, this.unreachable = false});
  final bool ok;
  final Map<String, String> errors;
  final bool unreachable;
}
