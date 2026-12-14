import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import '../core/links.dart';
import 'passport_models.dart';

final passportProvider = AsyncNotifierProvider<PassportController, PassportData>(PassportController.new);

class PassportController extends AsyncNotifier<PassportData> {
  @override
  Future<PassportData> build() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      return await ref.read(apiProvider).passport(token);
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

  /// Download PDF: asks the server for a five-minute address and opens it in the phone's browser. False when it could not.
  Future<bool> download() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return false;
    final url = await ref.read(apiProvider).passportFileLink(token);
    if (url == null) return false;
    return ref.read(linkOpenerProvider)(url);
  }
}

/// The public Passport check for the member's own passport (DC-335). Read again each time the screen opens.
final passportStatusProvider = FutureProvider.autoDispose<PassportStatusInfo>((ref) async {
  final token = await ref.read(sessionStoreProvider).read();
  if (token == null) throw const HomeUnauthorized();
  try {
    return await ref.read(apiProvider).passportStatus(token);
  } on HomeUnauthorized {
    Future.microtask(() => ref.read(authProvider.notifier).restore());
    rethrow;
  }
});
