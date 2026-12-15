import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import 'skill_levels_models.dart';
import 'tools_models.dart' show ItemFailure, ItemSaveResult;

final skillLevelsProvider = AsyncNotifierProvider.autoDispose<SkillLevelsController, SkillLevelsData>(SkillLevelsController.new);

class SkillLevelsController extends AsyncNotifier<SkillLevelsData> {
  @override
  Future<SkillLevelsData> build() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      return await ref.read(apiProvider).skillLevels(token);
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

  /// Saves the student's own level for one skill. Success reads the list again; an ended session asks the app to check who is signed in.
  Future<ItemSaveResult> save(String code, int level) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return const ItemSaveResult(ok: false, failure: ItemFailure.session);
    final r = await ref.read(apiProvider).saveSkillLevel(token, code: code, level: level);
    if (r.ok) await refresh();
    if (r.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    return r;
  }
}
