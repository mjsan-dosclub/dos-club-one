import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import 'internships_models.dart';
import 'tools_models.dart' show ItemFailure, ItemSaveResult;

final internshipsProvider = AsyncNotifierProvider.autoDispose<InternshipsController, InternshipsData>(InternshipsController.new);

class InternshipsController extends AsyncNotifier<InternshipsData> {
  @override
  Future<InternshipsData> build() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      return await ref.read(apiProvider).internships(token);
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

  /// Add (no [id]) or change one entry. Success reads the list again; an ended session asks the app to check who is signed in.
  Future<ItemSaveResult> save({String? id, required InternshipInput input}) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return const ItemSaveResult(ok: false, failure: ItemFailure.session);
    return _after(await ref.read(apiProvider).saveInternship(token, id: id, input: input));
  }

  Future<ItemSaveResult> delete(String id) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return const ItemSaveResult(ok: false, failure: ItemFailure.session);
    return _after(await ref.read(apiProvider).deleteInternship(token, id));
  }

  Future<ItemSaveResult> _after(ItemSaveResult r) async {
    if (r.ok) await refresh();
    if (r.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    return r;
  }
}
