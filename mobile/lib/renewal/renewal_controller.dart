import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import '../core/links.dart';
import 'id_card_picker.dart';
import 'renewal_models.dart';

final renewalProvider = AsyncNotifierProvider<RenewalController, RenewalData>(RenewalController.new);

class RenewalController extends AsyncNotifier<RenewalData> {
  @override
  Future<RenewalData> build() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      final r = await ref.read(apiProvider).renewal(token);
      if (r == null) throw const HomeUnavailable(); // a student whose college holds the seat never gets here
      return r;
    } on HomeUnauthorized {
      Future.microtask(() => ref.read(authProvider.notifier).restore());
      rethrow;
    }
  }

  Future<void> refresh() async {
    ref.invalidateSelf();
    try {
      await future;
    } on Object {
      // the error is in `state`; the screen shows it
    }
  }

  static const _jpgMessage = 'The ID card must be a JPG.';

  /// Sends the picked card. The same checks as the server run first so a wrong file does not travel.
  Future<RenewalActionResult> sendCard(String degreeLevel, PickedCard card) async {
    final jpg = RegExp(r'\.jpe?g$', caseSensitive: false).hasMatch(card.name) && card.bytes.length > 2 && card.bytes[0] == 0xff && card.bytes[1] == 0xd8 && card.bytes[2] == 0xff;
    if (!jpg) return const RenewalActionResult(ok: false, message: _jpgMessage);
    if (card.bytes.length > 2 * 1024 * 1024) return const RenewalActionResult(ok: false, message: 'The ID card is larger than 2 MB. Send a smaller JPG.');
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return const RenewalActionResult(ok: false, message: 'Sign in again to continue.');
    final r = await ref.read(apiProvider).sendIdCard(token, degreeLevel: degreeLevel, fileName: card.name, bytes: card.bytes);
    if (r.ok) await refresh();
    return r;
  }

  Future<void> withdrawCard() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return;
    await ref.read(apiProvider).withdrawIdCard(token);
    await refresh();
  }

  /// Continue to payment: the server makes the waiting renewal; the payment page opens in the phone's browser.
  Future<PayStart> pay(String yearOfStudy) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return const PayStart(message: 'Sign in again to continue.');
    final r = await ref.read(apiProvider).startPayment(token, yearOfStudy);
    if (r.url != null) await ref.read(linkOpenerProvider)(r.url!);
    return r;
  }

  Future<PaymentStatus?> status(String id) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return null;
    return ref.read(apiProvider).paymentStatus(token, id);
  }
}
