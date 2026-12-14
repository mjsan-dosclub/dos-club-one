import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import 'tools_models.dart';

final toolsProvider = AsyncNotifierProvider.autoDispose<ToolsController, ToolList>(ToolsController.new);

class ToolsController extends AsyncNotifier<ToolList> {
  @override
  Future<ToolList> build() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      return await ref.read(apiProvider).tools(token);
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

  /// Add (no [id]) or change one tool. On success the list is read again.
  Future<ItemSaveResult> save({String? id, required ToolInput input}) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return const ItemSaveResult(ok: false, failure: ItemFailure.session);
    final r = await ref.read(apiProvider).saveTool(token, id: id, input: input);
    return _after(r);
  }

  Future<ItemSaveResult> delete(String id) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return const ItemSaveResult(ok: false, failure: ItemFailure.session);
    final r = await ref.read(apiProvider).deleteTool(token, id);
    return _after(r);
  }

  /// Success: read the list again. A session that ended: ask the app to check who is signed in (it shows sign-in or the right blocked screen).
  Future<ItemSaveResult> _after(ItemSaveResult r) async {
    if (r.ok) await refresh();
    if (r.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    return r;
  }
}
