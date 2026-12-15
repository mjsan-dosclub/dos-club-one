/// `/api/mobile/renewal` for boards M26 to M28 (DC-298). Dates are calendar days (2027-12-15).
class RenewalClaim {
  const RenewalClaim({required this.status, required this.degreeLevel, required this.fileName, required this.reason});
  final String status; // UNDER_REVIEW | APPROVED | NOT_APPROVED
  final String degreeLevel, fileName;
  final String? reason;
  factory RenewalClaim.fromJson(Map<String, dynamic> j) => RenewalClaim(status: j['status'] as String, degreeLevel: j['degreeLevel'] as String, fileName: j['fileName'] as String, reason: j['reason'] as String?);
}

class RenewalQuote {
  const RenewalQuote({required this.tier, required this.price, required this.gatewayPercent});
  final String tier; // STUDYING | UNDER_1Y | OVER_1Y | MASTERS
  final int price;
  final num gatewayPercent;
  factory RenewalQuote.fromJson(Map<String, dynamic> j) => RenewalQuote(tier: j['tier'] as String, price: (j['price'] as num).toInt(), gatewayPercent: j['gatewayPercent'] as num);
}

class RenewalData {
  const RenewalData({
    required this.state,
    required this.joinedOn,
    required this.due,
    required this.newLastDay,
    required this.termKind,
    required this.daysLeft,
    required this.renewedUntil,
    required this.passOutYear,
    required this.yearOfStudy,
    required this.yearOptions,
    required this.claim,
    required this.quote,
    required this.canPay,
  });
  final String state; // renew | renewed | grace | ended | seat_not_kept
  final String? joinedOn, due, newLastDay, termKind, renewedUntil, yearOfStudy;
  final int? daysLeft, passOutYear;
  final List<String> yearOptions;
  final RenewalClaim? claim;
  final RenewalQuote? quote;
  final bool canPay;

  factory RenewalData.fromJson(Map<String, dynamic> j) => RenewalData(
        state: j['state'] as String,
        joinedOn: j['joinedOn'] as String?,
        due: j['due'] as String?,
        newLastDay: j['newLastDay'] as String?,
        termKind: j['termKind'] as String?,
        daysLeft: (j['daysLeft'] as num?)?.toInt(),
        renewedUntil: j['renewedUntil'] as String?,
        passOutYear: (j['passOutYear'] as num?)?.toInt(),
        yearOfStudy: j['yearOfStudy'] as String?,
        yearOptions: [for (final y in (j['yearOptions'] as List)) y as String],
        claim: j['claim'] == null ? null : RenewalClaim.fromJson(j['claim'] as Map<String, dynamic>),
        quote: j['quote'] == null ? null : RenewalQuote.fromJson(j['quote'] as Map<String, dynamic>),
        canPay: j['canPay'] as bool,
      );
}

/// What a student action (send the ID card, withdraw it) answered; [message] is the server's words when it refused.
class RenewalActionResult {
  const RenewalActionResult({required this.ok, this.message});
  final bool ok;
  final String? message;
}

/// Continue to payment: the payment page address, or the server's words when it refused.
class PayStart {
  const PayStart({this.id, this.url, this.message});
  final String? id;
  final Uri? url;
  final String? message;
}

/// The result of one renewal: CONFIRMING | PAID | NOT_PAID | CANCELLED.
class PaymentStatus {
  const PaymentStatus({required this.status, required this.renewedUntil, required this.termStart});
  final String status;
  final String? renewedUntil, termStart;
  factory PaymentStatus.fromJson(Map<String, dynamic> j) => PaymentStatus(status: j['status'] as String, renewedUntil: j['renewedUntil'] as String?, termStart: j['termStart'] as String?);
}
