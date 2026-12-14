import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import 'personal_models.dart';
import 'tools_models.dart' show ItemFailure, ItemSaveResult;

final personalProvider = AsyncNotifierProvider.autoDispose<PersonalController, PersonalData>(PersonalController.new);

class PersonalController extends AsyncNotifier<PersonalData> {
  @override
  Future<PersonalData> build() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      return await ref.read(apiProvider).personal(token);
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

  /// Save the details. Success reads them again; an ended session asks the app to check who is signed in.
  Future<ItemSaveResult> save(PersonalInput input) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return const ItemSaveResult(ok: false, failure: ItemFailure.session);
    final r = await ref.read(apiProvider).savePersonal(token, input);
    if (r.ok) await refresh();
    if (r.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    return r;
  }
}
