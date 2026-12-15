import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import 'registration_models.dart';

final registrationProvider = AsyncNotifierProvider.autoDispose<RegistrationController, RegistrationForm>(RegistrationController.new);

class RegistrationController extends AsyncNotifier<RegistrationForm> {
  @override
  Future<RegistrationForm> build() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      return await ref.read(apiProvider).registrationForm(token);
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

  /// Save and continue. On success the student has registered; the caller moves on.
  Future<RegistrationResult> save(RegistrationInput input) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return const RegistrationResult(ok: false, unreachable: true);
    return ref.read(apiProvider).register(token, input);
  }
}
