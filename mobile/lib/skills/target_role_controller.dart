import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import 'target_role_models.dart';
import 'tools_models.dart' show ItemFailure, ItemSaveResult;

final targetRoleProvider = AsyncNotifierProvider.autoDispose<TargetRoleController, TargetRoleData>(TargetRoleController.new);

class TargetRoleController extends AsyncNotifier<TargetRoleData> {
  @override
  Future<TargetRoleData> build() => _load('');

  Future<TargetRoleData> _load(String q) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      return await ref.read(apiProvider).targetRole(token, q);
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

  /// Look for roles with these job words. The role now set stays on screen while the answer comes; a failed search keeps the old list.
  Future<bool> search(String q) async {
    try {
      final d = await _load(q);
      state = AsyncData(d);
      return true;
    } on Object {
      return false;
    }
  }

  /// Save the chosen role, or clear it with null. Success reads the screen again with the same words; an ended session asks the app to check who is signed in.
  Future<ItemSaveResult> save(String? roleId) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return const ItemSaveResult(ok: false, failure: ItemFailure.session);
    final r = await ref.read(apiProvider).saveTargetRole(token, roleId);
    if (r.ok) await search(state.value?.query ?? '');
    if (r.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    return r;
  }
}
