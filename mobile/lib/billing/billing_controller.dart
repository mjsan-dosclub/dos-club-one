import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import '../core/links.dart';
import 'billing_models.dart';

final billingProvider = AsyncNotifierProvider<BillingController, BillingData>(BillingController.new);

class BillingController extends AsyncNotifier<BillingData> {
  @override
  Future<BillingData> build() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      final b = await ref.read(apiProvider).billing(token);
      if (b == null) throw const HomeUnavailable(); // a college-paid student never gets here: More hides the row
      return b;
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

  /// Receipt: asks the server for a five-minute address and opens it in the phone's browser. False when it could not.
  Future<bool> receipt(String id) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return false;
    final url = await ref.read(apiProvider).receiptLink(token, id);
    if (url == null) return false;
    return ref.read(linkOpenerProvider)(url);
  }
}
