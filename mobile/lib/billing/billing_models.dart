/// `/api/mobile/billing` for board M29 (DC-295). Dates are calendar days (2027-12-15), prices whole rupees.
class BillingPayment {
  const BillingPayment({required this.id, required this.on, required this.price, required this.status, required this.kind, required this.receipt});
  final String id;
  final String on;
  final int price;
  final String status; // PAID | CONFIRMING | NOT_PAID | CANCELLED
  final String kind; // joining | renewal
  final bool receipt;

  factory BillingPayment.fromJson(Map<String, dynamic> j) => BillingPayment(id: j['id'] as String, on: j['on'] as String, price: (j['price'] as num).toInt(), status: j['status'] as String, kind: j['kind'] as String, receipt: j['receipt'] as bool);
}

class BillingData {
  const BillingData({
    required this.status,
    required this.start,
    required this.lastDay,
    required this.due,
    required this.state,
    required this.renewedUntil,
    required this.price,
    required this.priceOn,
    required this.gatewayPercent,
    required this.idCardApprovedOn,
    required this.open,
    required this.opensOn,
    required this.renewUrl,
    required this.history,
  });
  final String status; // active | grace | expired
  final String? start, lastDay, due, renewedUntil, priceOn, idCardApprovedOn, opensOn;
  final String state;
  final int? price;
  final num gatewayPercent;
  final bool open;
  final String renewUrl;
  final List<BillingPayment> history;

  factory BillingData.fromJson(Map<String, dynamic> j) => BillingData(
        status: j['status'] as String,
        start: j['start'] as String?,
        lastDay: j['lastDay'] as String?,
        due: j['due'] as String?,
        state: j['state'] as String,
        renewedUntil: j['renewedUntil'] as String?,
        price: (j['price'] as num?)?.toInt(),
        priceOn: j['priceOn'] as String?,
        gatewayPercent: j['gatewayPercent'] as num,
        idCardApprovedOn: j['idCardApprovedOn'] as String?,
        open: j['open'] as bool,
        opensOn: j['opensOn'] as String?,
        renewUrl: j['renewUrl'] as String,
        history: [for (final h in j['history'] as List<dynamic>) BillingPayment.fromJson(h as Map<String, dynamic>)],
      );
}
